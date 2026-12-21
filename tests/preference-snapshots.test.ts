import { beforeEach, describe, expect, test } from "bun:test";

import { ensureDom } from "@/test-utils/register-dom";
import { getDashboardRowPreferences, setDashboardRowPreferences } from "@/utils/dashboard-row-preferences";
import { getDetailsViewPreferences, setDetailsViewPreferences } from "@/utils/details-view-preferences";
import { getLibraryOrder, setLibraryOrder } from "@/utils/library-order-preferences";
import { getLibraryViewPreferences, setLibraryViewPreferences } from "@/utils/library-view-preferences";

/** useSyncExternalStore requires the same parsed object for an unchanged stored value. */

ensureDom();

beforeEach(() => {
	localStorage.clear();
});

describe("local preference snapshots", () => {
	test("dashboard row preferences keep identity until the stored value changes", () => {
		const first = getDashboardRowPreferences("profile-1");
		expect(getDashboardRowPreferences("profile-1")).toBe(first);
		setDashboardRowPreferences("profile-1", {
			hidden: ["popular"],
			order: ["continueWatching", "recommendations", "lastAdded", "popular"],
		});
		const next = getDashboardRowPreferences("profile-1");
		expect(next).not.toBe(first);
		expect(next.hidden).toEqual(["popular"]);
	});

	test("library view preferences keep identity until the stored value changes", () => {
		const first = getLibraryViewPreferences("profile-1");
		expect(getLibraryViewPreferences("profile-1")).toBe(first);
		setLibraryViewPreferences("profile-1", { ...first, view: "list" });
		expect(getLibraryViewPreferences("profile-1")).not.toBe(first);
	});

	test("library order keeps identity until the stored value changes", () => {
		const first = getLibraryOrder("profile-1");
		expect(getLibraryOrder("profile-1")).toBe(first);
		setLibraryOrder("profile-1", ["library-b", "library-a"]);
		const next = getLibraryOrder("profile-1");
		expect(next).not.toBe(first);
		expect(next).toEqual(["library-b", "library-a"]);
	});

	test("details view preferences keep identity until the stored value changes", () => {
		const first = getDetailsViewPreferences("profile-1");
		expect(getDetailsViewPreferences("profile-1")).toBe(first);
		setDetailsViewPreferences("profile-1", { ...first, hiddenSections: ["cast"] });
		expect(getDetailsViewPreferences("profile-1")).not.toBe(first);
	});
});
