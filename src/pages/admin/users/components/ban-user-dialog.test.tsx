import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A pending ban must not be dismissible, a blocked close keeps the reason, and the reason field has an accessible name. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { BanUserDialog } = await import("./ban-user-dialog");

const REASON_NAME = /Reason/;

afterEach(() => cleanup());
registerDomSuite();

function setup(isPending: boolean) {
	const onOpenChange = mock((_open: boolean) => undefined);
	const element = (pending: boolean) => (
		<BanUserDialog userName="Alice" isPending={pending} onOpenChange={onOpenChange} onConfirm={() => undefined} />
	);
	const view = render(element(isPending));

	return { onOpenChange, element, view };
}

/** Base UI mounts the portal a tick after render; wait for the dialog before querying inside it. */
async function dialog(view: ReturnType<typeof render>) {
	await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());

	return within(view.baseElement);
}

describe("BanUserDialog", () => {
	test("the reason field is reachable by its accessible name, not only its placeholder", async () => {
		const { view } = setup(false);
		const scope = await dialog(view);

		expect(scope.getByRole("textbox", { name: REASON_NAME })).toBeTruthy();
	});

	test("a blocked close while pending keeps the typed reason and does not call onOpenChange", async () => {
		const { onOpenChange, element, view } = setup(false);
		const scope = await dialog(view);
		const input = scope.getByRole("textbox", { name: REASON_NAME });

		fireEvent.change(input, { target: { value: "spam bot" } });
		view.rerender(element(true));

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));

		expect(onOpenChange).not.toHaveBeenCalled();
		expect((input as HTMLInputElement).value).toBe("spam bot");

		view.rerender(element(false));
		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect((input as HTMLInputElement).value).toBe("");
	});
});
