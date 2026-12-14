import { beforeEach, describe, expect, test } from "bun:test";
import { ensureDom } from "@/test-utils/register-dom";
import { DEFAULT_DASHBOARD_ROW_PREFERENCES, getDashboardRowPreferences, setDashboardRowPreferences } from "./dashboard-row-preferences";
import { DEFAULT_DETAILS_VIEW_PREFERENCES, getDetailsViewPreferences, setDetailsViewPreferences } from "./details-view-preferences";
import { resetDevicePreferences } from "./device-preferences";
import { DEFAULT_UI_SCALE, getUiScale, setUiScale } from "./interface-scale";
import { getLibraryOrder, setLibraryOrder } from "./library-order-preferences";
import { DEFAULT_LIBRARY_VIEW_PREFERENCES, getLibraryViewPreferences, setLibraryViewPreferences } from "./library-view-preferences";
import { DEFAULT_PROFILE_ACCENT, getProfileAccent, setProfileAccent } from "./profile-accent";
import { getSpoilerFree, setSpoilerFree } from "./spoiler-free-preferences";
import {
	DEFAULT_IMAGE_WIDTH_LIMIT,
	getBackdropBlur,
	getImageWidthLimit,
	setBackdropBlur,
	setImageWidthLimit,
} from "./web-display-preferences";

/** The "This device" reset clears every local fallback for the profile and leaves other profiles alone. */

ensureDom();

const PROFILE_ID = "profile-1";

beforeEach(() => {
	localStorage.clear();
	// The width reader caches per raw string; clearing behind its back is fine
	// because the next read compares against the now-null raw value.
});

describe("resetDevicePreferences", () => {
	test("returns every local preference of the profile to its default", () => {
		setDetailsViewPreferences(PROFILE_ID, { hiddenSections: ["cast"], metaOrder: ["genres", "year", "versions"] });
		setDashboardRowPreferences(PROFILE_ID, { hidden: ["popular"], order: ["popular", "continueWatching", "recommendations", "lastAdded"] });
		setLibraryViewPreferences(PROFILE_ID, {
			...DEFAULT_LIBRARY_VIEW_PREFERENCES,
			view: "list",
			cardSize: "large",
			defaultFilters: { type: "movie", genreIds: ["genre-1"], sortBy: "releaseDate", sortOrder: "desc" },
		});
		setLibraryOrder(PROFILE_ID, ["library-b", "library-a"]);
		setSpoilerFree(PROFILE_ID, true);
		setUiScale(PROFILE_ID, 125);
		setProfileAccent(PROFILE_ID, "rose");
		setBackdropBlur(true);
		setImageWidthLimit(1080);

		resetDevicePreferences(PROFILE_ID);

		expect(getDetailsViewPreferences(PROFILE_ID)).toEqual(DEFAULT_DETAILS_VIEW_PREFERENCES);
		expect(getDashboardRowPreferences(PROFILE_ID)).toEqual(DEFAULT_DASHBOARD_ROW_PREFERENCES);
		expect(getLibraryViewPreferences(PROFILE_ID)).toEqual(DEFAULT_LIBRARY_VIEW_PREFERENCES);
		expect(getLibraryOrder(PROFILE_ID)).toEqual([]);
		expect(getSpoilerFree(PROFILE_ID)).toBe(false);
		expect(getUiScale(PROFILE_ID)).toBe(DEFAULT_UI_SCALE);
		expect(getProfileAccent(PROFILE_ID)).toBe(DEFAULT_PROFILE_ACCENT);
		expect(getBackdropBlur()).toBe(false);
		expect(getImageWidthLimit()).toBe(DEFAULT_IMAGE_WIDTH_LIMIT);
	});

	test("does not touch another profile's local preferences", () => {
		setDetailsViewPreferences("profile-2", { hiddenSections: ["similar"], metaOrder: ["year", "genres", "versions"] });
		setSpoilerFree("profile-2", true);
		setUiScale("profile-2", 110);

		resetDevicePreferences(PROFILE_ID);

		expect(getDetailsViewPreferences("profile-2").hiddenSections).toEqual(["similar"]);
		expect(getSpoilerFree("profile-2")).toBe(true);
		expect(getUiScale("profile-2")).toBe(110);
	});
});
