import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import type { ProfileInsights } from "@reelvault/sdk";
import { cleanup, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The all-time range has no previous window, so the trend comparison must disappear. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => unregisterDom());

const { InsightsKpiGrid } = await import("@/pages/user/insights/sections/insights-kpi-grid");

function insight(previousPeriodMinutes: number | null): ProfileInsights {
	return {
		range: previousPeriodMinutes === null ? "all" : "30d",
		totalMinutes: 180,
		previousPeriodMinutes,
		dailyAverageMinutes: 6,
		titlesWatched: 1,
		completedTitlesCount: 1,
		longestSessionMinutes: 180,
		topGenre: { name: "Drama", minutes: 180 },
		topActor: null,
		topMovies: [],
		topShows: [],
		genresDistribution: [],
		hourlyHeatmap: [],
		dailyActivity: [{ date: "2026-11-29", minutes: 180 }],
	};
}

describe("insights KPI grid without a previous period", () => {
	test("all-time insights hide the change comparison but keep the daily average", () => {
		const view = render(<InsightsKpiGrid insight={insight(null)} selectedRange="all" />);

		expect(view.queryByText("Change compared to the previous period")).toBeNull();
		expect(view.queryAllByText("1h")).toHaveLength(0);
		expect(view.getByText("0h 6m")).not.toBeNull();
	});

	test("a monthly range still shows the change and its trend badge", () => {
		const view = render(<InsightsKpiGrid insight={insight(120)} selectedRange="30d" />);

		expect(view.getByText("Change compared to the previous period")).not.toBeNull();
		expect(view.getAllByText("1h")).toHaveLength(2);
	});
});
