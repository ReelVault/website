import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * While an apply is running the preview dialog must not close. Both
 * `MaintenanceConfirmation` paths are pinned: the bare server token (updates)
 * and the typed phrase (settings import/reset).
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { ConfirmPreviewDialog } = await import("./confirm-preview-dialog");

afterEach(() => cleanup());
registerDomSuite();

function deferred() {
	let resolveGate!: (value: unknown) => void;
	const promise = new Promise<unknown>((resolve) => {
		resolveGate = resolve;
	});

	return { promise, resolve: (value: unknown) => resolveGate(value) };
}

/** Base UI mounts the portal a tick after render; wait for the dialog before querying inside it. */
async function dialog(view: ReturnType<typeof render>) {
	await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());

	return within(view.baseElement);
}

describe("ConfirmPreviewDialog pending guard", () => {
	test("a token-only apply blocks the close button until it settles", async () => {
		const gate = deferred();
		const onOpenChange = mock((_open: boolean) => undefined);
		const onApply = mock((_token: string) => gate.promise);
		const view = render(
			<ConfirmPreviewDialog
				open
				onOpenChange={onOpenChange}
				title="Preview"
				confirmToken="tok-1"
				applyLabel="Apply now"
				onApply={onApply}
				requireTypedPhrase={false}
			/>,
		);
		const scope = await dialog(view);

		fireEvent.click(scope.getByRole("button", { name: "Apply now" }));
		await waitFor(() => expect(scope.getByText(m.maintenance_preview_apply_pending())).toBeTruthy());
		expect(onApply).toHaveBeenCalledWith("tok-1");

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));
		expect(onOpenChange).not.toHaveBeenCalled();

		act(() => {
			gate.resolve(undefined);
		});
		await waitFor(() => expect(scope.getByRole("button", { name: "Apply now" })).toBeTruthy());

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	test("a typed-phrase apply blocks the close button and clears the phrase on settle", async () => {
		const gate = deferred();
		const onOpenChange = mock((_open: boolean) => undefined);
		const onApply = mock((_token: string) => gate.promise);
		const phrase = m.maintenance_confirm_phrase();
		const view = render(<ConfirmPreviewDialog open onOpenChange={onOpenChange} title="Preview" confirmToken="tok-2" onApply={onApply} />);
		const scope = await dialog(view);
		const input = view.baseElement.querySelector<HTMLInputElement>("#maintenance-confirm-phrase");

		expect(input).not.toBeNull();
		fireEvent.change(input as HTMLInputElement, { target: { value: phrase } });
		fireEvent.click(scope.getByRole("button", { name: m.maintenance_confirm_apply() }));
		await waitFor(() => expect(scope.getByText(m.maintenance_preview_apply_pending())).toBeTruthy());

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));
		expect(onOpenChange).not.toHaveBeenCalled();

		act(() => {
			gate.resolve(undefined);
		});
		await waitFor(() => expect(scope.getByRole("button", { name: m.maintenance_confirm_apply() })).toBeTruthy());
		expect((input as HTMLInputElement).value).toBe("");

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
