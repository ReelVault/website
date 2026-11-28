import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { HourlyHeatmapPoint } from "@reelvault/sdk";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * F-40 / DEC-10: the clickable controls on the analytics, audit and libraries admin screens must grow to
 * 40 px on coarse pointers while desktop density stays unchanged. Visual-only labels keep their size.
 */

const ROOT = join(import.meta.dir, "..", "..", "src");
const source = (path: string) => readFileSync(join(ROOT, path), "utf8");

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
	test("all 168 activity cells request a 40 px coarse-pointer minimum and the grid can scroll to fit them", () => {
		const view = render(<InsightsHourlyHeatmap heatmap={heatmap} />);
		const cells = view.container.querySelectorAll("button[aria-label*=':00–']");

		expect(cells).toHaveLength(168);
		for (const cell of cells) {
			expect(cell.className).toContain("pointer-coarse:min-h-10");
			expect(cell.className).toContain("pointer-coarse:min-w-10");
		}

		// 36 px label + 24 × 40 px cells + 24 × 4 px gaps, so cells are never squeezed below 40 px.
		expect(source("pages/user/insights/components/insights-hourly-heatmap.tsx")).toContain("pointer-coarse:min-w-[1092px]");
	});

	test("the audit row action grows to 40 px on coarse pointers but keeps the dense desktop height", () => {
		const view = render(<AuditEntryRow entry={entry} />);
		const row = view.getByRole("button", { expanded: false });

		expect(row.className).toContain("pointer-coarse:min-h-10");
		expect(row.className).toContain("sm:min-h-8");
	});

	test("the library source-directories toggle grows to 40 px on coarse pointers", () => {
		expect(source("pages/admin/libraries/components/library-card.tsx")).toContain("pointer-coarse:min-h-10 pointer-coarse:min-w-10");
	});

	test("icon-only copy controls next to audit and library data also grow to 40 px on coarse pointers", () => {
		expect(source("pages/admin/audit/components/audit-detail-inspector.tsx")).toContain("pointer-coarse:size-10");
		expect(source("pages/admin/libraries/components/library-path-row.tsx")).toContain("pointer-coarse:size-10");
	});

	test("visual-only labels keep their small typography and gain no touch classes", () => {
		const pathsSection = source("pages/admin/libraries/components/library-paths-section.tsx");
		expect(pathsSection).toContain("<Label>{m.admin_libraries_source_directories_with_media()}</Label>");
		expect(pathsSection).not.toContain("pointer-coarse:");

		const heatmapSource = source("pages/user/insights/components/insights-hourly-heatmap.tsx");
		expect(heatmapSource).toContain('className="text-muted-foreground text-xs font-bold"');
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
