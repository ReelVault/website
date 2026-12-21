import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The trigger renders eagerly (no lazy chunk in the way); only the dialog
 * content mounts after the click. A pending confirm keeps the dialog open
 * until the async action settles, then closes it.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { ConfirmAction } = await import("./confirm-action");

afterEach(() => cleanup());
registerDomSuite();

function deferred() {
	let resolveGate!: (value: unknown) => void;
	const promise = new Promise<unknown>((resolve) => {
		resolveGate = resolve;
	});

	return { promise, resolve: (value: unknown) => resolveGate(value) };
}

describe("ConfirmAction", () => {
	test("the trigger is in the DOM immediately and opens the dialog on click", async () => {
		const onConfirm = mock(() => undefined);
		const view = render(
			<ConfirmAction
				trigger={<button type="button">Delete thing</button>}
				title="Delete thing?"
				description="Sure?"
				onConfirm={onConfirm}
			/>,
		);

		const trigger = view.getByRole("button", { name: "Delete thing" });
		expect(trigger).toBeTruthy();

		fireEvent.click(trigger);

		const scope = within(view.baseElement);
		const dialog = await scope.findByRole("alertdialog");
		expect(within(dialog).getByText("Delete thing?")).toBeTruthy();
		expect(within(dialog).getByText("Sure?")).toBeTruthy();
	});

	// While the gated action is in flight the pending state must be
	// visible: the confirm button shows the processing label and both
	// buttons are disabled (the Escape/backdrop guard reads the same flag).
	test("a gated confirm keeps the dialog open and closes on settle", async () => {
		const gate = deferred();
		const onConfirm = mock(() => gate.promise);
		const view = render(
			<ConfirmAction
				trigger={<button type="button">Delete thing</button>}
				title="Delete thing?"
				description="Sure?"
				confirmLabel="Delete"
				onConfirm={onConfirm}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Delete thing" }));
		const scope = within(view.baseElement);
		const dialog = await scope.findByRole("alertdialog");

		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
			await new Promise((resolve) => {
				setTimeout(resolve, 50);
			});
		});
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(scope.getByRole("alertdialog")).toBe(dialog);
		const confirmButton = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Processing…" });
		expect(confirmButton.disabled).toBe(true);
		expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true);

		await act(async () => {
			gate.resolve(undefined);
			await Promise.resolve();
		});

		await waitFor(() => expect(scope.queryByRole("alertdialog")).toBeNull(), { timeout: 3000 });
	});

	test("a second confirm click while pending does not run the action again", async () => {
		const gate = deferred();
		const onConfirm = mock(() => gate.promise);
		const view = render(
			<ConfirmAction
				trigger={<button type="button">Delete thing</button>}
				title="Delete thing?"
				description="Sure?"
				confirmLabel="Delete"
				onConfirm={onConfirm}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Delete thing" }));
		const scope = within(view.baseElement);
		const dialog = await scope.findByRole("alertdialog");

		act(() => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
		});
		const pendingButton = await within(dialog).findByRole("button", { name: "Processing…" });
		act(() => {
			fireEvent.click(pendingButton);
			fireEvent.click(pendingButton);
		});
		expect(onConfirm).toHaveBeenCalledTimes(1);

		await act(async () => {
			gate.resolve(undefined);
			await Promise.resolve();
		});
		await waitFor(() => expect(scope.queryByRole("alertdialog")).toBeNull(), { timeout: 3000 });
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	test("confirmDisabled keeps the confirm action disabled and never calls onConfirm", async () => {
		const onConfirm = mock(() => undefined);
		const view = render(
			<ConfirmAction
				trigger={<button type="button">Delete thing</button>}
				title="Delete thing?"
				description="Sure?"
				confirmLabel="Delete"
				confirmDisabled
				onConfirm={onConfirm}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Delete thing" }));
		const scope = within(view.baseElement);

		await act(async () => {
			const dialog = await scope.findByRole("alertdialog");
			const confirm = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Delete" });
			expect(confirm.disabled).toBe(true);
			fireEvent.click(confirm);
		});
		expect(onConfirm).not.toHaveBeenCalled();
	});

	test("a failing confirm reports through onError, stays open, and clears pending", async () => {
		const failure = new Error("boom");
		const onConfirm = mock(() => Promise.reject(failure));
		const onError = mock(() => undefined);
		const view = render(
			<ConfirmAction
				trigger={<button type="button">Delete thing</button>}
				title="Delete thing?"
				description="Sure?"
				confirmLabel="Delete"
				onConfirm={onConfirm}
				onError={onError}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Delete thing" }));
		const scope = within(view.baseElement);
		const dialog = await scope.findByRole("alertdialog");

		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
			await new Promise((resolve) => {
				setTimeout(resolve, 50);
			});
		});

		expect(onError).toHaveBeenCalledTimes(1);
		expect(onError).toHaveBeenCalledWith(failure);
		expect(scope.getByRole("alertdialog")).toBe(dialog);
		const confirmButton = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Delete" });
		expect(confirmButton.disabled).toBe(false);
		expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(false);
	});
});
