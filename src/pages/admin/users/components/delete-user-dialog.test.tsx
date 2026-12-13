import { afterEach, describe, expect, mock, test } from "bun:test";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A pending deletion must not be dismissible behind the running mutation. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { DeleteUserDialog } = await import("./delete-user-dialog");

afterEach(() => cleanup());
registerDomSuite();

function setup(isPending: boolean) {
	const onOpenChange = mock((_open: boolean) => undefined);
	const view = render(<DeleteUserDialog userName="Alice" isPending={isPending} onOpenChange={onOpenChange} onConfirm={() => undefined} />);

	return { onOpenChange, view };
}

/** Base UI mounts the portal a tick after render; wait for the dialog before querying inside it. */
async function dialog(view: ReturnType<typeof render>) {
	await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());

	return within(view.baseElement);
}

describe("DeleteUserDialog pending guard", () => {
	test("the close button does not dismiss the dialog while deletion is pending", async () => {
		const { onOpenChange, view } = setup(true);
		const scope = await dialog(view);

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));

		expect(onOpenChange).not.toHaveBeenCalled();
	});

	test("the close button dismisses the dialog when nothing is pending", async () => {
		const { onOpenChange, view } = setup(false);
		const scope = await dialog(view);

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
