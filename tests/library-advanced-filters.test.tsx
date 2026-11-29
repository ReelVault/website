import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { LibraryToolbarProps } from "@/pages/web/_libraries/components/library-toolbar";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./ui/register-dom";

const MORE_FILTERS = /More filters/;
const MORE_FILTERS_WITH_COUNT = /More filters 2/;
const GENRE = /Genre/;
const YEAR = /Year/;
const RATING = /Rating/;
const noop = () => undefined;

overwriteGetLocale(() => "en");
ensureDom();

await mock.module("@/client/hooks/use-rating-scale", () => ({ useRatingScale: () => "like" }));
await mock.module("@/hooks/use-overlay-history", () => ({ useOverlayHistory: () => undefined }));

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");
const { countAdvancedFilters } = await import("@/pages/web/_libraries/components/library-advanced-filters");
const { LibraryToolbar } = await import("@/pages/web/_libraries/components/library-toolbar");

function props(patch: Partial<LibraryToolbarProps> = {}): LibraryToolbarProps {
	return {
		view: "grid",
		cardSize: "normal",
		setView: noop,
		setCardSize: noop,
		libraryName: "Movies",
		totalItems: 3,
		searchTerm: "",
		setSearchTerm: noop,
		genres: [{ id: "genre-1", name: "Drama" }],
		facetCounts: undefined,
		selectedGenres: [],
		setSelectedGenres: noop,
		range: [1900, 2026],
		setRange: noop,
		yearRange: { min: 1900, max: 2026 },
		ratingRange: [0, 10],
		setRatingRange: noop,
		ratingRangeBounds: { min: 0, max: 10 },
		durationRange: [0, 240],
		setDurationRange: noop,
		durationBounds: { min: 0, max: 240 },
		watchedStatus: "all",
		setWatchedStatus: noop,
		userRating: "all",
		setUserRating: noop,
		activeLetter: "",
		setActiveLetter: noop,
		decade: "",
		setDecade: noop,
		resolution: "",
		setResolution: noop,
		audioLanguage: "",
		setAudioLanguage: noop,
		subtitleLanguage: "",
		setSubtitleLanguage: noop,
		groupBy: "none",
		setGroupBy: noop,
		foldersFirst: false,
		setFoldersFirst: noop,
		unwatchedFirst: false,
		setUnwatchedFirst: noop,
		newIn7Days: false,
		setNewIn7Days: noop,
		sortBy: "title",
		setSortBy: noop,
		sortOrder: "asc",
		setSortOrder: noop,
		onReset: noop,
		...patch,
	};
}

afterEach(() => cleanup());
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("advanced filter disclosure", () => {
	test("every advanced control contributes one badge", () => {
		expect(countAdvancedFilters(props())).toBe(0);
		expect(
			countAdvancedFilters(
				props({
					decade: "2020",
					resolution: "1080p",
					audioLanguage: "en",
					subtitleLanguage: "pl",
					durationRange: [20, 120],
					watchedStatus: "watched",
					userRating: "liked",
					activeLetter: "A",
					groupBy: "decade",
					foldersFirst: true,
					unwatchedFirst: true,
					newIn7Days: true,
				}),
			),
		).toBe(12);
	});

	test("only search, genre, year, rating and sorting stay on the toolbar", () => {
		const view = render(<LibraryToolbar {...props()} />);

		expect(view.getAllByRole("button", { name: MORE_FILTERS }).length).toBeGreaterThan(0);
		expect(view.getAllByRole("button", { name: GENRE }).length).toBeGreaterThan(0);
		expect(view.getAllByRole("button", { name: YEAR }).length).toBeGreaterThan(0);
		expect(view.getAllByRole("button", { name: RATING }).length).toBeGreaterThan(0);
		expect(view.queryByRole("button", { name: "Decade" })).toBeNull();
		expect(view.queryByRole("button", { name: "Resolution" })).toBeNull();
	});

	test("active advanced filters are counted and shown as removable chips", () => {
		const removed: string[] = [];
		const view = render(
			<LibraryToolbar
				{...props({
					decade: "2020",
					newIn7Days: true,
					setDecade: () => removed.push("decade"),
					setNewIn7Days: () => removed.push("newIn7Days"),
				})}
			/>,
		);

		expect(countAdvancedFilters(props({ decade: "2020", newIn7Days: true }))).toBe(2);
		expect(view.getAllByRole("button", { name: MORE_FILTERS_WITH_COUNT }).length).toBeGreaterThan(0);
		expect(view.getByText("Decade: 2020s")).not.toBeNull();
		expect(view.getByText("New in 7 days")).not.toBeNull();

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "Remove filter: Decade: 2020s" }));
		});
		expect(removed).toEqual(["decade"]);
	});

	test("opening More filters reveals the grouped advanced sections", () => {
		const view = render(<LibraryToolbar {...props()} />);
		const trigger = view.getAllByRole("button", { name: MORE_FILTERS })[0];
		if (!trigger) throw new Error("More filters trigger is missing");

		act(() => {
			fireEvent.click(trigger);
		});

		expect(view.getByText("Video & audio")).not.toBeNull();
		expect(view.getByText("Viewing")).not.toBeNull();
		expect(view.getByText("Organisation")).not.toBeNull();
		expect(view.getByText("Recently added")).not.toBeNull();
	});
});
