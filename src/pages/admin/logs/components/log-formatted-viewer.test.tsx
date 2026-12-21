import { afterEach, describe, expect, test } from "bun:test";

import type { AdminLogEntry } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { LogFormattedViewer } from "./log-formatted-viewer";

/** A log row's button names the whole record, so the expanded state travels on `aria-expanded`/`aria-controls`, not on the name. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

const DISK_FULL_ROW = /Disk full/;

const LOGS: AdminLogEntry[] = [
	{ levelName: "error", timestamp: "2026-01-01T10:00:00.000Z", module: "scanner", msg: "Disk full" },
	{ levelName: "info", timestamp: "2026-01-01T10:01:00.000Z", module: "server", msg: "Started" },
];

afterEach(cleanup);
registerDomSuite();

describe("formatted log viewer rows", () => {
	test("a collapsed row reports collapsed and expands to details it controls", () => {
		const view = render(<LogFormattedViewer logs={LOGS} />);

		const row = view.getByRole("button", { name: DISK_FULL_ROW });
		expect(row.getAttribute("aria-expanded")).toBe("false");
		expect(row.getAttribute("aria-controls")).toBeNull();
		expect(view.queryByText("Entry details")).toBeNull();

		fireEvent.click(row);

		const expandedRow = view.getByRole("button", { name: DISK_FULL_ROW });
		expect(expandedRow.getAttribute("aria-expanded")).toBe("true");
		const controlsId = expandedRow.getAttribute("aria-controls");
		expect(controlsId).not.toBeNull();
		expect(document.getElementById(controlsId ?? "")?.textContent).toContain("Disk full");
		expect(view.getByText("Entry details")).toBeTruthy();
	});

	test("clicking the expanded row collapses it again", () => {
		const view = render(<LogFormattedViewer logs={LOGS} />);
		const row = view.getByRole("button", { name: DISK_FULL_ROW });

		fireEvent.click(row);
		fireEvent.click(view.getByRole("button", { name: DISK_FULL_ROW }));

		expect(view.getByRole("button", { name: DISK_FULL_ROW }).getAttribute("aria-expanded")).toBe("false");
		expect(view.queryByText("Entry details")).toBeNull();
	});
});
