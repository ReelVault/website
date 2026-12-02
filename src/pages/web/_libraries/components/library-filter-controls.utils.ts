import { m } from "@/paraglide/messages";
import type { RatingScale } from "@/utils/rating-scale";
import type { LibraryRatingFilter, LibraryWatchedFilter } from "./use-library-logic";

export const LIBRARY_LETTERS = [
	"#",
	"A",
	"B",
	"C",
	"D",
	"E",
	"F",
	"G",
	"H",
	"I",
	"J",
	"K",
	"L",
	"M",
	"N",
	"O",
	"P",
	"Q",
	"R",
	"S",
	"T",
	"U",
	"V",
	"W",
	"X",
	"Y",
	"Z",
] as const;

const WATCHED_LABELS: Record<LibraryWatchedFilter, () => string> = {
	all: () => m.common_all(),
	watched: () => m.web_watched_status_watched(),
	unwatched: () => m.web_watched_status_unwatched(),
	in_progress: () => m.web_watched_status_in_progress(),
};

const RATING_LABELS: Record<LibraryRatingFilter, () => string> = {
	all: () => m.common_all(),
	liked: () => m.web_rating_liked(),
	disliked: () => m.web_rating_disliked(),
	unrated: () => m.web_no_rating(),
};

export function watchedLabel(value: LibraryWatchedFilter): string {
	return WATCHED_LABELS[value]();
}

export function ratingLabel(value: LibraryRatingFilter): string {
	return RATING_LABELS[value]();
}

/**
 * User ratings are stored server-side as a 0–2 bucket; the numeric scales only
 * change how that bucket is described in the filter (4/10 and up is "liked").
 */
export function ratingFilterLabel(value: LibraryRatingFilter, scale: RatingScale): string {
	if (value === "all" || value === "unrated" || scale === "like") return ratingLabel(value);
	const min = scale === "five" ? 2 : 4;
	const max = scale === "five" ? 5 : 10;

	return value === "liked" ? m.web_rating_filter_liked_threshold({ min, max }) : m.web_rating_filter_disliked_threshold({ min, max });
}

export function resolutionLabel(value: string): string {
	return value === "other" ? m.web_filter_resolution_other() : value.toUpperCase();
}

export function decadeLabel(value: string): string {
	return m.web_filter_decade_option({ decade: value });
}

export function languageLabel(value: string): string {
	return value.toUpperCase();
}
