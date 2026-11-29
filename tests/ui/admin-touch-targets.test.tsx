import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { HourlyHeatmapPoint } from "@reelvault/sdk";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * F-40 / DEC-10: the clickable controls on the analytics, audit and libraries admin screens must grow to
 * 40 px on coarse pointers while desktop density stays unchanged. Visual-only labels keep their size.
 */

const MONDAY_CELL = /Monday, 20:00/;

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => unregisterDom());

const { AuditEntryRow } = await import("@/pages/admin/audit/components/audit-entry-row");
const { InsightsHourlyHeatmap } = await import("@/pages/user/insights/components/insights-hourly-heatmap");

const heatmap: HourlyHeatmapPoint[] = [
	{ dayOfWeek: 1, hour: 20, minutes: 90 },
	{ dayOfWeek: 5, hour: 8, minutes: 30 },
];

const entry = {
	id: "audit-1",
	actorUserId: null,
	action: "update" as const,
	resourceType: "library",
	resourceId: null,
	resourceName: null,
	summary: "Changed a library",
	before: null,
	after: null,
	requestId: null,
	ipAddress: null,
	userAgent: null,
	createdAt: "2026-01-02T03:04:05.000Z",
};

describe("touch targets on the admin screens", () => {
	test("renders one labelled activity cell for every hour of the week", () => {
		const view = render(<InsightsHourlyHeatmap heatmap={heatmap} />);
		const cells = view.container.querySelectorAll("button[aria-label*=':00–']");

		expect(cells).toHaveLength(168);
	});

	test("the audit row action stays a keyboard-reachable native button and toggles on activation", () => {
		const view = render(<AuditEntryRow entry={entry} />);
		const row = view.getByRole("button", { expanded: false }) as HTMLButtonElement;

		expect(row.tagName).toBe("BUTTON");
		expect(row.tabIndex).toBe(0);
		expect(row.hasAttribute("disabled")).toBe(false);
		act(() => row.focus());
		expect(document.activeElement).toBe(row);

		fireEvent.click(row);
		expect(view.getByRole("button", { expanded: true }).getAttribute("data-entry-id")).toBe("audit-1");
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
