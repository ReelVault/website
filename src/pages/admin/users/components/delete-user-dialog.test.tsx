import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A pending deletion must not be dismissible behind the running mutation. */

ensureDom();
overwriteGetLocale(() => "en");

interface PreviewState {
	data: { dryRun: true; profiles: number; sessions: number; files: number; pluginRefusals: number } | undefined;
	isLoading: boolean;
	isPending: boolean;
	isFetching: boolean;
	error: Error | null;
	refetch: () => Promise<unknown>;
}

let previewState: PreviewState = {
	data: { dryRun: true, profiles: 2, sessions: 3, files: 1, pluginRefusals: 0 },
	isLoading: false,
	isPending: false,
	isFetching: false,
	error: null,
	refetch: () => Promise.resolve(),
};

await mock.module("@/client/hooks/use-admin-delete-preview", () => ({
	useAdminDeleteUserPreview: () => previewState,
}));

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { DeleteUserDialog } = await import("./delete-user-dialog");

afterEach(() => cleanup());
registerDomSuite();

function setup(isPending: boolean) {
	const onOpenChange = mock((_open: boolean) => undefined);
	const view = render(
		<DeleteUserDialog userName="Alice" userId="user-1" isPending={isPending} onOpenChange={onOpenChange} onConfirm={() => undefined} />,
	);

	return { onOpenChange, view };
}

/** Base UI mounts the portal a tick after render; wait for the dialog before querying inside it. */
async function dialog(view: ReturnType<typeof render>) {
	await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());

	return within(view.baseElement);
}

afterEach(() => {
	previewState = {
		data: { dryRun: true, profiles: 2, sessions: 3, files: 1, pluginRefusals: 0 },
		isLoading: false,
		isPending: false,
		isFetching: false,
		error: null,
		refetch: () => Promise.resolve(),
	};
});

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

describe("DeleteUserDialog dryRun preview", () => {
	test("shows the server impact counts and only enables deletion once the preview loaded", async () => {
		previewState = {
			data: undefined,
			isLoading: true,
			isPending: true,
			isFetching: true,
			error: null,
			refetch: () => Promise.resolve(),
		};
		const onConfirm = mock(() => undefined);
		const view = render(
			<DeleteUserDialog userName="Alice" userId="user-1" isPending={false} onOpenChange={() => undefined} onConfirm={onConfirm} />,
		);
		const scope = await dialog(view);
		const deleteButton = () => scope.getByRole<HTMLButtonElement>("button", { name: m.admin_users_delete_account() });

		expect(scope.getByText(m.admin_users_delete_preview_loading())).toBeTruthy();
		expect(deleteButton().disabled).toBe(true);
		fireEvent.click(deleteButton());
		expect(onConfirm).not.toHaveBeenCalled();

		previewState = {
			...previewState,
			data: { dryRun: true, profiles: 4, sessions: 5, files: 6, pluginRefusals: 1 },
			isLoading: false,
			isPending: false,
			isFetching: false,
		};
		view.rerender(
			<DeleteUserDialog userName="Alice" userId="user-1" isPending={false} onOpenChange={() => undefined} onConfirm={onConfirm} />,
		);

		expect(scope.getByText("4")).toBeTruthy();
		expect(scope.getByText("5")).toBeTruthy();
		expect(scope.getByText("6")).toBeTruthy();
		expect(scope.getByText(m.admin_users_delete_preview_plugin_refusal_warning())).toBeTruthy();
		expect(deleteButton().disabled).toBe(false);

		fireEvent.click(deleteButton());
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});
});
