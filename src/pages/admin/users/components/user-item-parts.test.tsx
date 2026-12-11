import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { AdminUser } from "@reelvault/sdk";
import type { ReactNode } from "react";
import type { UserActions } from "@/pages/admin/users/components/user-item-parts";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Admin controls follow the action decisions on the server DTO. A viewer's role
 * never decides what a button does: `allowed` disables it and `reason` explains
 * why. These tests render the real controls with allowed and refused decisions.
 * Mocks are installed in `beforeAll` so other UI test files' module stubs cannot
 * leak into the components under test.
 */

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noop = () => Promise.resolve();

function TestLink({ children, className }: { children: ReactNode; className?: string }) {
	return <span className={className}>{children}</span>;
}

let UserActionsComponent: typeof UserActions;

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useNavigate: () => () => Promise.resolve(),
		useSearch: () => ({}),
	}));

	({ UserActions: UserActionsComponent } = await import("@/pages/admin/users/components/user-item-parts"));
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function adminUser(actions: AdminUser["actions"]): AdminUser {
	return {
		id: "user-1",
		name: "Ada",
		email: "ada@example.com",
		role: "user",
		banned: false,
		banReason: null,
		banExpires: null,
		twoFactorEnabled: false,
		lastActiveAt: null,
		activeSessionCount: 0,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		actions,
	};
}

describe("admin user actions", () => {
	test("an allowed manage and delete decision leaves the controls enabled", async () => {
		const user = adminUser({ manage: { allowed: true }, delete: { allowed: true } });
		const view = render(<UserActionsComponent user={user} isUpdating={false} onToggleBan={noop} onToggleRole={noop} onDelete={noop} />);

		expect((view.getByRole("button", { name: "Grant admin privileges" }) as HTMLButtonElement).disabled).toBe(false);
		expect(((await view.findByRole("button", { name: "Delete account Ada" })) as HTMLButtonElement).disabled).toBe(false);
		expect(view.queryByText("You cannot change your own account.")).toBeNull();
	});

	test("self and last-admin reasons disable the controls and stay visible", () => {
		const user = adminUser({
			manage: { allowed: false, reason: "user.self" },
			delete: { allowed: false, reason: "user.last_admin" },
		});
		const view = render(<UserActionsComponent user={user} isUpdating={false} onToggleBan={noop} onToggleRole={noop} onDelete={noop} />);

		expect((view.getByRole("button", { name: "Grant admin privileges" }) as HTMLButtonElement).disabled).toBe(true);
		expect((view.getByRole("button", { name: "Delete account Ada" }) as HTMLButtonElement).disabled).toBe(true);
		expect(view.getByText("You cannot change your own account.")).toBeTruthy();
		expect(view.getByText("This is the last administrator account.")).toBeTruthy();
	});
});
