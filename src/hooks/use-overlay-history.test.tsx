import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { StrictMode, useState } from "react";

import { Dialog } from "@/components/ui/dialog";
import { Sheet } from "@/components/ui/sheet";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The shared Dialog/Sheet wrappers own the Back handling: opening two overlays
 * stacks two synthetic history entries, Back closes only the top one, and a
 * UI close of the top overlay consumes its entry without closing the one below.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

function StackHarness() {
	const [dialogOpen, setDialogOpen] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);

	return (
		<>
			<button type="button" onClick={() => setDialogOpen(true)}>
				open-dialog
			</button>
			<button type="button" onClick={() => setSheetOpen(true)}>
				open-sheet
			</button>
			<button type="button" onClick={() => setSheetOpen(false)}>
				close-sheet
			</button>
			<button type="button" onClick={() => setDialogOpen(false)}>
				close-dialog
			</button>
			<p>{`dialog-${dialogOpen ? "open" : "closed"} sheet-${sheetOpen ? "open" : "closed"}`}</p>
			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<div>dialog-overlay</div>
			</Dialog>
			<Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
				<div>sheet-overlay</div>
			</Sheet>
		</>
	);
}

function historyOverlayId(): string | undefined {
	const state = window.history.state as { overlayId?: string } | null;

	return state?.overlayId;
}

beforeEach(() => {
	window.history.replaceState(null, "");
});

afterEach(async () => {
	cleanup();
	// Let an overlay's deferred history consume settle before the next test resets state.
	await new Promise((resolve) => {
		setTimeout(resolve, 0);
	});
});
registerDomSuite(() => undefined);

describe("overlay history stack", () => {
	test("StrictMode's double mount leaves one synthetic entry and keeps the overlay open", async () => {
		const view = render(
			<StrictMode>
				<StackHarness />
			</StrictMode>,
		);
		const baseLength = window.history.length;

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "open-dialog" }));
		});
		await new Promise((resolve) => {
			setTimeout(resolve, 20);
		});

		expect(window.history.length).toBe(baseLength + 1);
		expect(historyOverlayId()).toBeTruthy();
		expect(view.getByText("dialog-open sheet-closed")).toBeTruthy();
	});

	test("Back closes only the top overlay first, then restores the page entry", async () => {
		const view = render(<StackHarness />);
		const baseLength = window.history.length;

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "open-dialog" }));
		});
		const dialogId = historyOverlayId();
		expect(dialogId).toBeTruthy();
		expect(window.history.length).toBe(baseLength + 1);

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "open-sheet" }));
		});
		const sheetId = historyOverlayId();
		expect(sheetId).toBeTruthy();
		expect(sheetId).not.toBe(dialogId);
		expect(window.history.length).toBe(baseLength + 2);
		expect(view.getByText("dialog-open sheet-open")).toBeTruthy();

		act(() => {
			window.history.back();
		});
		await waitFor(() => expect(view.getByText("dialog-open sheet-closed")).toBeTruthy());
		expect(historyOverlayId()).toBe(dialogId);
		expect(window.history.length).toBe(baseLength + 2);

		act(() => {
			window.history.back();
		});
		await waitFor(() => expect(view.getByText("dialog-closed sheet-closed")).toBeTruthy());
		expect(historyOverlayId()).toBeUndefined();
	});

	test("a UI close of the top overlay consumes its entry and keeps the lower overlay open", async () => {
		const view = render(<StackHarness />);

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "open-dialog" }));
		});
		const dialogId = historyOverlayId();
		expect(dialogId).toBeTruthy();

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "open-sheet" }));
		});
		expect(historyOverlayId()).not.toBe(dialogId);

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "close-sheet" }));
		});
		await waitFor(() => expect(historyOverlayId()).toBe(dialogId));
		expect(view.getByText("dialog-open sheet-closed")).toBeTruthy();

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "close-dialog" }));
		});
		await waitFor(() => expect(historyOverlayId()).toBeUndefined());
		expect(view.getByText("dialog-closed sheet-closed")).toBeTruthy();
	});
});
