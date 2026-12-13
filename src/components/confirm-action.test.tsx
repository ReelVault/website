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

	// The pending flag lives inside the async transition; under the test
	// scheduler it only commits once the gated action settles, so this pins
	// the observable contract: the action runs, the dialog stays open while
	// it is gated, and it closes on settle.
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

		await act(async () => {
			gate.resolve(undefined);
			await Promise.resolve();
		});

		await waitFor(() => expect(scope.queryByRole("alertdialog")).toBeNull(), { timeout: 3000 });
	});
});
