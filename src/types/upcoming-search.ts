import type { UpcomingQuery } from "@reelvault/sdk/client";

export type DiscoverTypeFilter = NonNullable<UpcomingQuery["type"]>;

export const UPCOMING_TYPES: readonly DiscoverTypeFilter[] = ["any", "movie", "episode"];
export const UPCOMING_DEFAULT_DAYS = 30;
export const UPCOMING_MAX_DAYS = 90;
export const UPCOMING_PAGE_SIZE = 20;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface UpcomingPageSearch {
	from?: string;
	to?: string;
	libraryId?: string;
	type?: DiscoverTypeFilter;
	page?: number;
}

/** A date-only value must round-trip through UTC; `2026-02-30` is not a day. */
export function isDateOnly(value: unknown): value is string {
	if (typeof value !== "string" || !DAY_PATTERN.test(value)) return false;

	const parsed = Date.parse(`${value}T00:00:00.000Z`);

	return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

function toDay(date: Date): string {
	return date.toISOString().slice(0, 10);
}

export function addUtcDays(day: string, days: number): string {
	return toDay(new Date(Date.parse(`${day}T00:00:00.000Z`) + days * 86_400_000));
}

function spanDays(from: string, to: string): number {
	return (Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86_400_000;
}

/** The same 0–90 day window the server enforces, resolved before the request is sent. */
export function resolveUpcomingRange(search: UpcomingPageSearch, now: Date = new Date()): { from: string; to: string } {
	const today = toDay(now);
	const from = isDateOnly(search.from) ? search.from : today;
	const to = isDateOnly(search.to) ? search.to : addUtcDays(from, UPCOMING_DEFAULT_DAYS);
	const span = spanDays(from, to);

	if (span < 0 || span > UPCOMING_MAX_DAYS) {
		return { from: today, to: addUtcDays(today, UPCOMING_DEFAULT_DAYS) };
	}

	return { from, to };
}

/** The server's 10,000-row offset ceiling divided by this page's 20 rows, plus page one. */
export const UPCOMING_MAX_PAGE = 501;

/** Whole pages from 1 up to the offset ceiling; `1` stays out of the URL. */
export function parseUpcomingPage(value: unknown): number | undefined {
	if (typeof value !== "number" && typeof value !== "string") return undefined;

	const page = Number(value);

	return Number.isInteger(page) && page >= 1 && page <= UPCOMING_MAX_PAGE && value !== "" && page !== 1 ? page : undefined;
}

/** URL values are the source of truth: invalid dates and unknown filters are dropped, not guessed. */
export function upcomingSearchValidator(search: Record<string, unknown>): UpcomingPageSearch {
	const from = isDateOnly(search.from) ? search.from : undefined;
	const to = isDateOnly(search.to) ? search.to : undefined;
	const libraryId = typeof search.libraryId === "string" && search.libraryId !== "" ? search.libraryId : undefined;
	const type = UPCOMING_TYPES.find((candidate) => candidate === search.type);
	const page = parseUpcomingPage(search.page);

	return {
		...(from === undefined ? {} : { from }),
		...(to === undefined ? {} : { to }),
		...(libraryId === undefined ? {} : { libraryId }),
		...(type === undefined || type === "any" ? {} : { type }),
		...(page === undefined ? {} : { page }),
	};
}

/** Filter changes reset paging; paging itself keeps every other URL value. */
export function upcomingSearchWithPage(search: UpcomingPageSearch, page?: number): UpcomingPageSearch {
	return { ...search, ...(page === undefined || page <= 1 ? { page: undefined } : { page }) };
}
