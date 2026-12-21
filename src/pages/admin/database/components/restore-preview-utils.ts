import type { AdminDatabaseRestoreRequest, LibraryPathMapping } from "@reelvault/sdk/common";

import { safeUuid } from "@/utils/id-utils";

export interface RemapRow extends LibraryPathMapping {
	id: string;
}

export type RemapIssue = "empty" | "traversal" | "not_absolute" | "identity" | "duplicate_from" | "duplicate_to" | "overlap";

export type RemapIssues = Record<string, RemapIssue | undefined>;

const SEPARATOR = /[\\/]/;
const ABSOLUTE_ROOT = /^(\/|[A-Za-z]:[\\/]|\\\\)/;
const TRAILING_SEPARATORS = /\/+$/;
const DRIVE_ROOT = /^[A-Za-z]:\//;
const SLASH_ROOT = /^\/{1,2}/;

/**
 * The one path shape both validation and the sent payload use: trimmed, every
 * separator a forward slash, no trailing separators — except a bare root,
 * which stays intact (`/` POSIX, `C:/` drive, `//host/share` UNC). Stripping
 * the trailing separator from `C:/` would leave `C:`, which the server's
 * normalizeRoot rejects as not absolute. What was validated is exactly what
 * `remapFromRows` sends.
 */
function normalizePathRemap(value: string): string {
	const normalized = value.trim().replaceAll(/[\\/]/g, "/");
	const root = DRIVE_ROOT.exec(normalized)?.[0] ?? SLASH_ROOT.exec(normalized)?.[0] ?? "";
	const rest = normalized.slice(root.length).replace(TRAILING_SEPARATORS, "");
	if (rest !== "") return `${root}${rest}`;
	if (root === "" || root === "//") return "/";

	return root;
}

type RootIssue = Extract<RemapIssue, "traversal" | "not_absolute">;

/** Mirrors the server's root rules in the browser so an invalid remap never leaves the dialog. */
function rootIssue(value: string): RootIssue | null {
	if (value.includes("\0") || value.split(SEPARATOR).includes("..")) return "traversal";
	if (!ABSOLUTE_ROOT.test(value)) return "not_absolute";

	return null;
}

// A bare root (`/`, `C:/`) already ends in the separator, so the child
// prefix is the root itself rather than root + another slash.
function isAtOrUnder(value: string, parent: string): boolean {
	return value === parent || value.startsWith(parent.endsWith("/") ? parent : `${parent}/`);
}

function overlaps(left: string, right: string): boolean {
	return isAtOrUnder(left, right) || isAtOrUnder(right, left);
}

/**
 * Validates every row and returns an issue keyed by row id. The server repeats
 * these checks, but showing them before preview keeps the form understandable.
 */
export function validateRemapRows(rows: readonly RemapRow[]): RemapIssues {
	const issues: RemapIssues = {};
	const normalized: Array<{ id: string; from: string; to: string }> = [];

	for (const row of rows) {
		const from = row.from.trim();
		const to = row.to.trim();
		if (from === "" || to === "") {
			issues[row.id] = "empty";

			continue;
		}

		const issue = rootIssue(from) ?? rootIssue(to);
		if (issue !== null) {
			issues[row.id] = issue;

			continue;
		}

		const fromRoot = normalizePathRemap(from);
		const toRoot = normalizePathRemap(to);
		if (fromRoot === toRoot) {
			issues[row.id] = "identity";

			continue;
		}

		normalized.push({ id: row.id, from: fromRoot, to: toRoot });
	}

	for (const row of normalized) {
		const fromCount = normalized.filter((item) => item.from === row.from).length;
		const toCount = normalized.filter((item) => item.to === row.to).length;
		if (fromCount > 1) issues[row.id] = "duplicate_from";
		else if (toCount > 1) issues[row.id] = "duplicate_to";
	}

	for (let i = 0; i < normalized.length; i += 1) {
		for (let j = i + 1; j < normalized.length; j += 1) {
			const left = normalized[i];
			const right = normalized[j];
			if (left === undefined || right === undefined) continue;

			if (
				overlaps(left.from, right.from) ||
				overlaps(left.to, right.to) ||
				overlaps(left.from, right.to) ||
				overlaps(left.to, right.from)
			) {
				issues[left.id] ??= "overlap";
				issues[right.id] ??= "overlap";
			}
		}
	}

	return issues;
}

/** Only valid, complete rows are sent; an empty remap is omitted entirely. */
export function remapFromRows(rows: readonly RemapRow[]): LibraryPathMapping[] {
	const issues = validateRemapRows(rows);

	return rows
		.filter((row) => issues[row.id] === undefined)
		.map((row) => ({ from: normalizePathRemap(row.from), to: normalizePathRemap(row.to) }));
}

export function buildRestoreBody(fileName: string, rows: readonly RemapRow[], force = false): AdminDatabaseRestoreRequest {
	const pathRemap = remapFromRows(rows);

	return { fileName, ...(force ? { force: true } : {}), ...(pathRemap.length > 0 ? { pathRemap } : {}) };
}

export const newRemapRow = (): RemapRow => ({ id: safeUuid(), from: "", to: "" });
