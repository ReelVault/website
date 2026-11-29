export const RATING_SCALES = ["like", "five", "ten"] as const;
export type RatingScale = (typeof RATING_SCALES)[number];

export const DEFAULT_RATING_SCALE: RatingScale = "like";

const STORAGE_PREFIX = "reelvault:web:ratingScale:";

const listeners = new Set<() => void>();
let storageBound = false;

function readStored(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStored(key: string, value: string | null): void {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Private browsing can block storage; the in-memory preference still applies this session.
	}
}

function emit(): void {
	for (const listener of listeners) listener();
}

function bindStorageEvents(): void {
	if (storageBound || typeof window === "undefined") return;
	storageBound = true;
	window.addEventListener("storage", (event) => {
		if (event.key?.startsWith(STORAGE_PREFIX)) emit();
	});
}

export function parseRatingScale(raw: string | null | undefined): RatingScale {
	return RATING_SCALES.find((scale) => scale === raw) ?? DEFAULT_RATING_SCALE;
}

/** A display-only per-profile choice: the server profile has no rating-scale field. */
export function getRatingScale(profileId: string): RatingScale {
	return parseRatingScale(readStored(`${STORAGE_PREFIX}${profileId}`));
}

export function setRatingScale(profileId: string, scale: RatingScale): void {
	writeStored(`${STORAGE_PREFIX}${profileId}`, scale === DEFAULT_RATING_SCALE ? null : scale);
	emit();
}

export function resetRatingScale(profileId: string): void {
	setRatingScale(profileId, DEFAULT_RATING_SCALE);
}

export function subscribeRatingScale(listener: () => void): () => void {
	listeners.add(listener);
	bindStorageEvents();

	return () => {
		listeners.delete(listener);
	};
}

/** Server bucket thresholds for an exact 0–10 value (mirrors the rating service). */
export function ratingValueToBucket(value: number): 0 | 1 | 2 {
	if (value < 4) return 0;
	if (value < 7) return 1;

	return 2;
}

/** Legacy profiles store only the 0–2 bucket; map it to the middle of each range. */
export function legacyRatingValue(rating: number | null): 0 | 5 | 10 | null {
	if (rating === null) return null;
	if (rating <= 0) return 0;
	if (rating === 1) return 5;

	return 10;
}

export function ratingScaleMax(scale: RatingScale): 5 | 10 {
	if (scale === "five") return 5;

	return 10;
}

/** Steps shown by the rating buttons; the exact wire value is always 0–10. */
export function ratingScaleSteps(scale: RatingScale): number[] {
	if (scale === "like") return [0, 5, 10];

	return Array.from({ length: ratingScaleMax(scale) }, (_, index) => index + 1);
}

export function ratingValueForStep(scale: RatingScale, step: number): number {
	return scale === "five" ? step * 2 : step;
}

export function stepForRatingValue(scale: RatingScale, ratingValue: number | null): number | null {
	if (ratingValue === null) return null;
	if (scale === "five") return Math.round(ratingValue / 2);

	return Math.round(ratingValue);
}

/** Human-readable value on the chosen scale; whole numbers stay whole. */
export function formatRatingValue(ratingValue: number | null, scale: RatingScale): string {
	if (ratingValue === null) return "";

	const value = scale === "five" ? ratingValue / 2 : ratingValue;

	return `${Number.isInteger(value) ? value : value.toFixed(1)}/${ratingScaleMax(scale)}`;
}
