import type { AdminUpdateContractCompatibility } from "@reelvault/sdk";

/**
 * A plain semantic version as the server accepts it: `MAJOR.MINOR.PATCH` with one optional `-prerelease` or
 * `+build` suffix. Anything else (a leading `v`, two parts, free text) cannot prove a match or a mismatch.
 */
const CONTRACT_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:([-+])([0-9A-Za-z.-]+))?$/;
const NUMERIC_IDENTIFIER = /^\d+$/;

interface ParsedContract {
	major: number;
	minor: number;
	patch: number;
	/** The prerelease identifiers after `-`; build metadata after `+` does not take part in precedence. */
	prerelease: string | null;
}

function parseContract(version: string): ParsedContract | null {
	const match = CONTRACT_PATTERN.exec(version);
	if (match === null) return null;

	const [, major = "0", minor = "0", patch = "0", separator, suffix] = match;

	return {
		major: Number(major),
		minor: Number(minor),
		patch: Number(patch),
		prerelease: separator === "-" ? (suffix ?? null) : null,
	};
}

/** Semantic-version precedence for one pair of prerelease identifiers: numeric ones compare as numbers and rank lower. */
function compareIdentifiers(left: string, right: string): number {
	const leftNumeric = NUMERIC_IDENTIFIER.test(left);
	const rightNumeric = NUMERIC_IDENTIFIER.test(right);
	if (leftNumeric && rightNumeric) return Math.sign(Number(left) - Number(right));
	if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1;
	if (left === right) return 0;

	return left < right ? -1 : 1;
}

function comparePrerelease(left: string, right: string): number {
	const leftIdentifiers = left.split(".");
	const rightIdentifiers = right.split(".");
	const shared = Math.min(leftIdentifiers.length, rightIdentifiers.length);

	for (let index = 0; index < shared; index++) {
		const order = compareIdentifiers(leftIdentifiers[index] ?? "", rightIdentifiers[index] ?? "");
		if (order !== 0) return order;
	}

	return Math.sign(leftIdentifiers.length - rightIdentifiers.length);
}

function compareParsed(left: ParsedContract, right: ParsedContract): number {
	if (left.major !== right.major) return Math.sign(left.major - right.major);
	if (left.minor !== right.minor) return Math.sign(left.minor - right.minor);
	if (left.patch !== right.patch) return Math.sign(left.patch - right.patch);
	if (left.prerelease === right.prerelease) return 0;
	// A release outranks its own prerelease: `2.0.0` is newer than `2.0.0-rc.1`.
	if (left.prerelease === null) return 1;
	if (right.prerelease === null) return -1;

	return comparePrerelease(left.prerelease, right.prerelease);
}

export type ContractOrder = "matching" | "server_newer" | "web_newer";

/**
 * Which side speaks the newer contract, by semantic-version precedence, so `1.10.0` is newer than `1.9.0`.
 * Null when either side is not a plain semantic version.
 */
export function compareContractVersions(serverContract: string, webContract: string): ContractOrder | null {
	const server = parseContract(serverContract);
	const web = parseContract(webContract);
	if (server === null || web === null) return null;

	const order = compareParsed(server, web);
	if (order > 0) return "server_newer";
	if (order < 0) return "web_newer";

	return "matching";
}

/** The page's contract against the server's. `mismatch` means the two cannot be ordered and differ as text. */
export type ContractVerdict = ContractOrder | "mismatch";

/** The directional verdict; two versions that cannot be ordered are compared as text, as builds before 1.5.0 did. */
export function contractVerdictOf(serverContract: string, webContract: string): ContractVerdict {
	const order = compareContractVersions(serverContract, webContract);
	if (order !== null) return order;

	return serverContract === webContract ? "matching" : "mismatch";
}

/**
 * Only a server that speaks a newer contract than the page, or a contract the page cannot order against the
 * server, blocks the app. A page that is newer than the server stays usable: during a combined update the new
 * web UI is live before the server restarts.
 */
export function blocksPage(verdict: ContractVerdict): boolean {
	return verdict === "server_newer" || verdict === "mismatch";
}

/** The four states the Updates page shows, from the server's own comparison of the running server and the installed web UI. */
export type ContractState = "compatible" | "web_older" | "web_newer" | "updating";

const CONTRACT_STATES: Partial<Record<AdminUpdateContractCompatibility, ContractState>> = {
	matching: "compatible",
	server_newer: "web_older",
	web_newer: "web_newer",
	updating: "updating",
};

/**
 * Maps the server's `contractCompatibility`. Undefined (a server older than 1.5.0, or an unknown web contract) and any
 * value this page does not know claim nothing.
 */
export function contractStateOf(compatibility: AdminUpdateContractCompatibility | undefined): ContractState | null {
	if (compatibility === undefined) return null;

	return CONTRACT_STATES[compatibility] ?? null;
}
