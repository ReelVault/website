import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import type { HourlyHeatmapPoint } from "@reelvault/sdk";
import { act, cleanup, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * F-40 / DEC-10: the clickable controls on the analytics, audit and libraries admin screens must grow to
 * 40 px on coarse pointers while desktop density stays unchanged. Visual-only labels keep their size.
 */

const MONDAY_CELL = /Monday, 20:00/;

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => unregisterDom());

const { InsightsHourlyHeatmap } = await import("@/pages/user/insights/components/insights-hourly-heatmap");

const heatmap: HourlyHeatmapPoint[] = [
	{ dayOfWeek: 1, hour: 20, minutes: 90 },
	{ dayOfWeek: 5, hour: 8, minutes: 30 },
];

describe("touch targets on the admin screens", () => {
	test("renders one labelled activity cell for every hour of the week", () => {
		const view = render(<InsightsHourlyHeatmap heatmap={heatmap} />);
		const cells = view.container.querySelectorAll("button[aria-label*=':00–']");

		expect(cells).toHaveLength(168);
	});

	test("an activity cell stays a focusable native button with its accessible label", () => {
		const view = render(<InsightsHourlyHeatmap heatmap={heatmap} />);
		const cell = view.getByRole("button", { name: MONDAY_CELL }) as HTMLButtonElement;

		expect(cell.tagName).toBe("BUTTON");
		expect(cell.tabIndex).toBe(0);
		expect(cell.hasAttribute("disabled")).toBe(false);
		act(() => cell.focus());
		expect(document.activeElement).toBe(cell);
		expect(cell.getAttribute("aria-label")).toContain("1h 30m");
		act(() => cell.blur());
	});
});
