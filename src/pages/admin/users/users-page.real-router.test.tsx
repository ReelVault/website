import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type AdminUsersPageType from "@/pages/admin/users/users-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * With a real router: an external change of `?q=` must resync the users
 * search input and prime the data request at once, without the debounced
 * write-back first reverting the URL to the previous query (the same class
 * as media/curation, fixed there in `15aaf9c`). The data hooks are mocked;
 * the captured request is the observable results side, navigate attempts and
 * resolved URLs the URL side.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const requests: Array<{ search: string }> = [];
const noop = () => Promise.resolve();

let AdminUsersPageComponent: typeof AdminUsersPageType;

function TestUserFilterBar(props: {
	search?: string;
	onSearchChange?: (value: string) => void;
	onRoleChange?: (value: "admin" | "user" | undefined) => void;
	onStatusChange?: (value: "active" | "blocked" | undefined) => void;
}) {
	return (
		<div>
			<input aria-label="users search" value={props.search ?? ""} onChange={(event) => props.onSearchChange?.(event.currentTarget.value)} />
			<button type="button" onClick={() => props.onRoleChange?.("admin")}>
				set role admin
			</button>
			<button type="button" onClick={() => props.onStatusChange?.("blocked")}>
				set status blocked
			</button>
		</div>
	);
}

function TestUserTable(props: { users?: Array<{ id: string }>; onToggleSelectAll?: (ids: string[]) => void }) {
	return (
		<button type="button" onClick={() => props.onToggleSelectAll?.((props.users ?? []).map((user) => user.id))}>
			select all users
		</button>
	);
}

function TestAdminPageHeader(props: { title?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
	return (
		<div>
			{props.title}
			{props.actions}
			{props.children}
		</div>
	);
}

function TestAdminSection({ title, children }: { title?: ReactNode; children?: ReactNode }) {
	return (
		<div>
			{title}
			{children}
		</div>
	);
}

beforeAll(async () => {
	const usersHooks = await import("@/client/hooks/use-admin-users");
	await mock.module("@/client/hooks/use-admin-users", () => ({
		...usersHooks,
		useAdminUsers: (filters: { search: string }) => {
			requests.push({ search: filters.search });

			return {
				users: [{ id: "user-1", name: "Anna" }],
				total: 1,
				totalPages: 1,
				page: 1,
				isLoading: false,
				error: null,
				refetch: noop,
				createUser: noop,
				isCreating: false,
				updateUser: noop,
				deleteUser: noop,
				updatingId: undefined,
			};
		},
	}));

	const sessionHooks = await import("@/client/hooks/use-admin-user-sessions");
	await mock.module("@/client/hooks/use-admin-user-sessions", () => ({
		...sessionHooks,
		useRevokeUsersSessions: () => ({ mutateAsync: noop, isPending: false }),
	}));

	await mock.module("@/pages/admin/admin-ui", () => ({
		AdminPageHeader: TestAdminPageHeader,
		AdminSection: TestAdminSection,
	}));

	await mock.module("@/pages/admin/users/components/user-filter-bar", () => ({ UserFilterBar: TestUserFilterBar }));
	await mock.module("@/pages/admin/users/components/user-table", () => ({ UserTable: TestUserTable }));
	await mock.module("@/pages/admin/users/components/ban-user-dialog", () => ({ BanUserDialog: () => null }));
	await mock.module("@/pages/admin/users/components/delete-user-dialog", () => ({ DeleteUserDialog: () => null }));
	await mock.module("@/pages/admin/users/user-account-actions", () => ({
		blockAccount: () => Promise.resolve(true),
		unblockAccount: () => Promise.resolve(),
		toggleAccountRole: () => Promise.resolve(),
	}));

	({ default: AdminUsersPageComponent } = await import("@/pages/admin/users/users-page"));
});

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

function stringParam(value: unknown): string | undefined {
	return typeof value === "string" && value !== "" ? value : undefined;
}

function numberParam(value: unknown): number | undefined {
	return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const usersRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/users/",
		validateSearch: (search: Record<string, unknown>) => ({
			q: stringParam(search.q),
			role: stringParam(search.role),
			status: stringParam(search.status),
			page: numberParam(search.page),
		}),
		component: AdminUsersPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([usersRoute]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

function track(router: ReturnType<typeof createProbeRouter>) {
	const attempts: unknown[] = [];
	const originalNavigate = router.navigate.bind(router);
	type NavigateFn = typeof router.navigate;
	router.navigate = ((...args: Parameters<NavigateFn>) => {
		attempts.push(args[0]);

		return originalNavigate(...args);
	}) as NavigateFn;
	const seen: string[] = [];
	router.subscribe("onResolved", () => seen.push(router.state.location.searchStr));

	return { attempts, seen, mark: seen.length };
}

describe("admin users page ?q= resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/users/?q=anna");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("users search");
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/users/?q=external");
		});

		for (let tick = 0; tick < 100 && requests.at(-1)?.search !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedSearch = requests.at(-1)?.search;

		await act(async () => {
			await sleep(600);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedSearch).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/users/");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("users search");
		await act(async () => {
			await sleep(600);
		});
		const { attempts } = track(router);

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(600);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.search).toBe("typed");
		expect(attempts).toHaveLength(1);
	});

	test("the search input follows an external ?q= change", async () => {
		const router = createProbeRouter("/admin/users/?q=anna");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("users search");

		act(() => {
			router.history.push("/admin/users/?q=external");
		});

		await waitFor(() => expect((input as HTMLInputElement).value).toBe("external"));
	});

	test("typing a new query clears the selection from the previous result set", async () => {
		const router = createProbeRouter("/admin/users/");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("users search");

		fireEvent.click(await view.findByRole("button", { name: "select all users" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.change(input, { target: { value: "other" } });

		// Cleared in the input event itself, before the debounce settles.
		expect(view.queryByText("1 selected")).toBeNull();
	});

	test("changing the role or status filter clears the selection", async () => {
		const router = createProbeRouter("/admin/users/");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("users search");

		fireEvent.click(await view.findByRole("button", { name: "select all users" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.click(await view.findByRole("button", { name: "set role admin" }));
		expect(view.queryByText("1 selected")).toBeNull();

		fireEvent.click(await view.findByRole("button", { name: "select all users" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.click(await view.findByRole("button", { name: "set status blocked" }));
		expect(view.queryByText("1 selected")).toBeNull();
	});

	test("an external ?role= change clears the selection, a page change keeps it", async () => {
		const router = createProbeRouter("/admin/users/");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("users search");

		fireEvent.click(await view.findByRole("button", { name: "select all users" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		act(() => {
			router.history.push("/admin/users/?page=2");
		});
		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("page=2");
		});
		await act(async () => {
			await sleep(0);
		});
		expect(view.getByText("1 selected")).toBeTruthy();

		act(() => {
			router.history.push("/admin/users/?role=admin");
		});
		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("role=admin");
		});
		await waitFor(() => {
			expect(view.queryByText("1 selected")).toBeNull();
		});
	});
});
