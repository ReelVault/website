export const LIBRARY_RATING_MIN = 0;
export const LIBRARY_RATING_MAX = 10;

export type LibraryRatingRange = [number, number];

/** Slider steps are tenths; rounding keeps the URL and the server payload readable. */
function roundToTenth(value: number): number {
	return Math.round(value * 10) / 10;
}

function clampRating(value: number): number {
	return Math.min(LIBRARY_RATING_MAX, Math.max(LIBRARY_RATING_MIN, value));
}

export function parseRatingBound(raw: unknown, fallback: number): number {
	if (typeof raw !== "string" && typeof raw !== "number") return fallback;

	const value = Number(raw);
	if (!Number.isFinite(value)) return fallback;

	return roundToTenth(clampRating(value));
}

/** URL bounds are optional, decimal and order-independent: 8.9–6.7 means 6.7–8.9. */
export function ratingRangeFromParams(from: unknown, to: unknown): LibraryRatingRange {
	const low = parseRatingBound(from, LIBRARY_RATING_MIN);
	const high = parseRatingBound(to, LIBRARY_RATING_MAX);

	return [Math.min(low, high), Math.max(low, high)];
}

export function isDefaultRatingRange(range: readonly number[]): boolean {
	return range[0] === LIBRARY_RATING_MIN && range[1] === LIBRARY_RATING_MAX;
}

/** Round and order any slider/state commit before it reaches the URL or the server. */
export function normalizeRatingRange(range: readonly number[]): LibraryRatingRange {
	const low = roundToTenth(clampRating(range[0] ?? LIBRARY_RATING_MIN));
	const high = roundToTenth(clampRating(range[1] ?? LIBRARY_RATING_MAX));

	return [Math.min(low, high), Math.max(low, high)];
}
