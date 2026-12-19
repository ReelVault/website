#!/usr/bin/env bash
# ReelVault WEB release builder — packages the built web client for a release.
#
# Builds the website and assembles the web release artifact: the dist contents
# at the zip root (with the generated version.json), a SHA256SUMS.txt and a
# release.json compatibility manifest. Upload everything to a GitHub release
# of ReelVault/website — the server's update check reads it from there.
#
# release.json names the oldest server the UI runs with: the server of the same
# minor line (web release 1.5.1 needs server 1.5.0). It is derived from the
# version, the same rule that sets the API contract (scripts/check-release-alignment.ts),
# so the manifest and the contract cannot disagree.
#
# Usage:
#   ./scripts/release-web.sh <version> [options]
#
# Options:
#   --out <dir>                Output directory (default: dist/release).
#                              Relative paths are resolved from the current
#                              working directory.
#   -h, --help                 Show this help
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$ROOT/dist/release"

SEMVER_REGEX='^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.]+)?$'

usage() {
	awk 'NR > 1 && !/^#/ { exit } NR > 1 { sub(/^# ?/, ""); print }' "${BASH_SOURCE[0]}"
}

die() {
	echo "error: $*" >&2
	exit 1
}

VERSION=""
while [ $# -gt 0 ]; do
	case "$1" in
		--out)
			[ $# -ge 2 ] || die "--out needs a value"
			OUT_DIR="$2"
			shift 2
			;;
		-h | --help)
			usage
			exit 0
			;;
		-*)
			die "unknown option: $1"
			;;
		*)
			[ -z "$VERSION" ] || die "version already given: $VERSION (got extra '$1')"
			VERSION="$1"
			shift
			;;
	esac
done

[ -n "$VERSION" ] || {
	usage
	die "missing version (e.g. ./scripts/release-web.sh 0.2.0)"
}

# Both values end up in file names and in release.json, so they are anchored.
VERSION_NO_V="${VERSION#v}"
[[ "$VERSION_NO_V" =~ $SEMVER_REGEX ]] || die "version must look like 0.2.3 or v0.2.3 (got '$VERSION')"

for tool in bun unzip sha256sum jq; do
	command -v "$tool" >/dev/null || die "missing required tool: $tool"
done

# The oldest server is the API contract of this release's minor line: X.Y.0.
# It is derived, never declared, so release.json cannot drift from the contract.
IFS=. read -r RELEASE_MAJOR RELEASE_MINOR _ <<<"$VERSION_NO_V"
MIN_SERVER_VERSION="${RELEASE_MAJOR}.${RELEASE_MINOR}.0"

# Absolute path without creating it: `vite build` empties dist/ (and the
# default output directory lives inside it), so it is created after the build.
case "$OUT_DIR" in
	/*) ;;
	*) OUT_DIR="$PWD/$OUT_DIR" ;;
esac

# $1 = absolute zip path, $2 = directory whose contents land at the zip root.
if command -v zip >/dev/null; then
	ZIP_DIR() { (cd "$2" && zip -qr "$1" .); }
elif command -v 7z >/dev/null; then
	ZIP_DIR() { (cd "$2" && 7z a -tzip -mx=9 "$1" . >/dev/null); }
elif command -v python3 >/dev/null; then
	ZIP_DIR() { (cd "$2" && python3 -m zipfile -c "$1" .); }
else
	die "creating the .zip needs one of: zip, 7z, python3"
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/reelvault-web-release.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

echo "==> ReelVault Web ${VERSION_NO_V}"
echo "    output: ${OUT_DIR}"
echo "    min server: ${MIN_SERVER_VERSION}"

echo "==> Building web client"
( cd "$ROOT" && bun install --frozen-lockfile --no-progress )
# Ignore local .env files so a contributor's VITE_* values never ship in a release.
( cd "$ROOT" && REELVAULT_RELEASE_BUILD=1 bun run build )
[ -d "$ROOT/dist" ] || die "website build produced no dist/ directory"

# Guard against a stale build: version.json is generated from package.json by
# the vite build and must match the release version being packaged.
[ -f "$ROOT/dist/version.json" ] || die "dist/version.json missing after build"
BUILT_VERSION="$(jq -r '.version // empty' "$ROOT/dist/version.json")"
[ -n "$BUILT_VERSION" ] || die "dist/version.json has no version field"
if [ "$BUILT_VERSION" != "$VERSION_NO_V" ]; then
	die "dist/version.json says ${BUILT_VERSION} but the release is ${VERSION_NO_V} — bump the website package.json version first"
fi

echo "==> Assembling web release"
STAGE="$WORK/reelvault-web-${VERSION_NO_V}"
mkdir -p "$STAGE"
cp -a "$ROOT/dist/." "$STAGE/"
# A previous run's output lives inside dist/ by default; never pack it.
rm -rf "$STAGE/release"

# Created only now: the build above would have deleted it, and leftovers from
# an earlier run must not leak into SHA256SUMS.txt or the release.
mkdir -p "$OUT_DIR"
rm -f "$OUT_DIR"/reelvault-web-*.zip "$OUT_DIR/release.json" "$OUT_DIR/SHA256SUMS.txt"

ASSET="$OUT_DIR/reelvault-web-${VERSION_NO_V}.zip"
ZIP_DIR "$ASSET" "$STAGE"
unzip -tq "$ASSET" >/dev/null || die "created zip failed the integrity check"
echo "    -> $(basename "$ASSET")"

printf '{ "minServerVersion": "%s" }\n' "$MIN_SERVER_VERSION" >"$OUT_DIR/release.json"
echo "    -> release.json (minServerVersion: ${MIN_SERVER_VERSION})"

echo "==> Checksums"
# Bare file names (no './'): the server's checksumForFile matches them exactly.
( cd "$OUT_DIR" && sha256sum "reelvault-web-${VERSION_NO_V}.zip" release.json >SHA256SUMS.txt )

echo
echo "Done. Web release assets are in ${OUT_DIR}:"
ls -1 "$OUT_DIR"
echo

echo "Upload the files to a GitHub release of ReelVault/website, e.g.:"
echo "  gh release create v${VERSION_NO_V} --repo ReelVault/website --title \"ReelVault Web v${VERSION_NO_V}\" --generate-notes \"${OUT_DIR}/reelvault-web-${VERSION_NO_V}.zip\" \"${OUT_DIR}/SHA256SUMS.txt\" \"${OUT_DIR}/release.json\""
