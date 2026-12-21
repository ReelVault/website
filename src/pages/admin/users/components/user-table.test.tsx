import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import type { AdminUser } from "@/pages/admin/users/components/user-item-parts";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The header checkbox must report a partial selection as mixed, and every row
 * checkbox must name its user — a shared generic label makes keyboard/AT
 * navigation through the rows indistinguishable.
 */

ensureDom();
overwriteGetLocale(() => "en");

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router, Link: TestLink }));

const { cleanup, render } = await import("@testing-library/react");
const { UserTable } = await import("@/pages/admin/users/components/user-table");

function fakeUser(id: string, name: string): AdminUser {
	return {
		id,
		name,
		email: `${id}@example.test`,
		role: "user",
		banned: false,
		banReason: null,
		banExpires: null,
		twoFactorEnabled: false,
		lastActiveAt: null,
		activeSessionCount: 0,
		createdAt: "2026-01-01T10:00:00Z",
		updatedAt: "2026-01-01T10:00:00Z",
	};
}

const users = [fakeUser("user-1", "Anna"), fakeUser("user-2", "Bartek")];
const noopAsync = () => Promise.resolve();
const noopCopy = () => Promise.resolve(true);
const noop = () => undefined;

function renderTable(selectedIds: ReadonlySet<string>) {
	return render(
		<UserTable
			users={users}
			onToggleBan={noopAsync}
			onToggleRole={noopAsync}
			onDelete={noopAsync}
			onCopy={noopCopy}
			selectedIds={selectedIds}
			onToggleSelect={noop}
			onToggleSelectAll={noop}
		/>,
	);
}

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("user table selection", () => {
	test("a partial selection reports the mixed state on the header checkbox", () => {
		const view = renderTable(new Set(["user-1"]));
		const header = view.getByRole("checkbox", { name: "Select all users" }) as HTMLInputElement;

		expect(header.checked).toBe(false);
		expect(header.indeterminate).toBe(true);
	});

	test("a full selection is checked without the mixed state", () => {
		const view = renderTable(new Set(["user-1", "user-2"]));
		const header = view.getByRole("checkbox", { name: "Select all users" }) as HTMLInputElement;

		expect(header.checked).toBe(true);
		expect(header.indeterminate).toBe(false);
	});

	test("row checkboxes are named after their user", () => {
		const view = renderTable(new Set());

		expect(view.getByRole("checkbox", { name: "Select user Anna" })).toBeTruthy();
		expect(view.getByRole("checkbox", { name: "Select user Bartek" })).toBeTruthy();
		expect(view.queryByRole("checkbox", { name: "Select user" })).toBeNull();
	});
});
