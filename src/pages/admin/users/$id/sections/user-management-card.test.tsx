import { afterEach, describe, expect, mock, test } from "bun:test";

import type { AdminUser } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The user detail page delete confirmation shows the server's dryRun counts before confirming. */

ensureDom();
overwriteGetLocale(() => "en");

function ConfirmActionStub({
	trigger,
	confirmDisabled,
	description,
}: {
	trigger: ReactNode;
	confirmDisabled?: boolean;
	description?: ReactNode;
}) {
	return (
		<>
			<span data-testid="confirm-state">{confirmDisabled ? "disabled" : "ready"}</span>
			{trigger}
			{description}
		</>
	);
}

await mock.module("@/components/confirm-action", () => ({ ConfirmAction: ConfirmActionStub }));

const previewState = {
	data: { dryRun: true as const, profiles: 2, sessions: 3, files: 1, pluginRefusals: 0 },
	isLoading: false,
	isPending: false,
	isFetching: false,
	error: null as Error | null,
	refetch: () => Promise.resolve(),
};

await mock.module("@/client/hooks/use-admin-delete-preview", () => ({
	useAdminDeleteUserPreview: () => previewState,
}));

const { cleanup, render } = await import("@testing-library/react");
const { UserManagementCard } = await import("@/pages/admin/users/$id/sections/user-management-card");

const USER: AdminUser = {
	id: "user-1",
	name: "Alice",
	email: "alice@example.com",
	role: "user",
	banned: false,
	banReason: null,
	banExpires: null,
	twoFactorEnabled: false,
	lastActiveAt: null,
	activeSessionCount: 0,
	createdAt: "2026-01-01T10:00:00.000Z",
	updatedAt: "2026-01-01T10:00:00.000Z",
	actions: { manage: { allowed: true }, delete: { allowed: true } },
};

afterEach(cleanup);
registerDomSuite(() => mock.restore());

describe("UserManagementCard delete preview", () => {
	test("renders dry-run counts and enables the delete confirmation after load", () => {
		const view = render(
			<UserManagementCard
				user={USER}
				isLoading={false}
				isUpdating={false}
				isDeleting={false}
				onToggleRole={() => undefined}
				onToggleBan={() => undefined}
				onOpenPassword={() => undefined}
				onRemoveUser={() => undefined}
			/>,
		);

		expect(view.getByText(m.admin_users_delete_preview_title())).toBeTruthy();
		expect(view.getByText("2")).toBeTruthy();
		expect(view.getByText("3")).toBeTruthy();
		expect(view.getByTestId("confirm-state").textContent).toBe("ready");
	});
});
