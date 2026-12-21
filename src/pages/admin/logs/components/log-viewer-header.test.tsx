import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { LogViewerHeader } from "./log-viewer-header";

/** The icon-only delete names its action; the fullscreen toggle names its action per state and reports it as pressed. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

const BASE_PROPS = {
	activeFile: { id: "log-1", name: "reelvault.log", type: "server" as const, size: 123, modifiedAt: "2026-01-01T00:00:00.000Z" },
	effectiveFileId: "log-1",
	viewMode: "formatted" as const,
	hasCopied: false,
	totalEntries: 2,
	isFullscreen: false,
	isDeleting: false,
	onCopyRaw: () => undefined,
	onDeleteFile: () => undefined,
	onToggleFullscreen: () => undefined,
};

afterEach(cleanup);
registerDomSuite();

describe("log viewer header", () => {
	test("the icon-only delete button is named by its action", () => {
		const view = render(<LogViewerHeader {...BASE_PROPS} />);

		expect(view.getByRole("button", { name: "Delete this log file" })).toBeTruthy();
	});

	test("fullscreen announces its action and pressed state per state", () => {
		const onToggleFullscreen = mock(() => undefined);
		const view = render(<LogViewerHeader {...BASE_PROPS} onToggleFullscreen={onToggleFullscreen} />);

		const toggle = view.getByRole("button", { name: "Fullscreen" });
		expect(toggle.getAttribute("aria-pressed")).toBe("false");

		fireEvent.click(toggle);
		expect(onToggleFullscreen).toHaveBeenCalledTimes(1);

		view.rerender(<LogViewerHeader {...BASE_PROPS} isFullscreen onToggleFullscreen={onToggleFullscreen} />);

		const pressedToggle = view.getByRole("button", { name: "Close fullscreen (Esc)" });
		expect(pressedToggle.getAttribute("aria-pressed")).toBe("true");
	});
});
