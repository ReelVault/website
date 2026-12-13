import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type AdminPeoplePageType from "@/pages/admin/people/people-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * With a real router: an external change of `?q=` must resync the people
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
const noopVoid = () => undefined;

let AdminPeoplePageComponent: typeof AdminPeoplePageType;

function TestAdminSearch(props: { value?: string; onChange?: (value: string) => void }) {
	return <input aria-label="people search" value={props.value ?? ""} onChange={(event) => props.onChange?.(event.currentTarget.value)} />;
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

function TestAdminSection({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function TestAdminSelectAll() {
	return null;
}

function TestAdminSelectionBar({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

beforeAll(async () => {
	const peopleHooks = await import("@/client/hooks/use-admin-people");
	await mock.module("@/client/hooks/use-admin-people", () => ({
		...peopleHooks,
		useAdminPeople: (search?: string) => {
			requests.push({ search: search ?? "" });

			return { people: [], total: 0, totalPages: 1, isLoading: false, error: null, refetch: noop };
		},
	}));

	const personHooks = await import("@/client/hooks/use-person-data");
	await mock.module("@/client/hooks/use-person-data", () => ({
		...personHooks,
		useBulkRefreshPeople: () => ({ mutateAsync: noop, isPending: false }),
		useRefreshPerson: () => ({ mutate: noopVoid }),
		useRefreshPersonImage: () => ({ mutate: noopVoid }),
	}));

	await mock.module("@/pages/admin/admin-ui", () => ({
		AdminPageHeader: TestAdminPageHeader,
		AdminSearch: TestAdminSearch,
		AdminSection: TestAdminSection,
		AdminSelectAll: TestAdminSelectAll,
		AdminSelectionBar: TestAdminSelectionBar,
	}));

	await mock.module("@/pages/admin/people/components/person-card", () => ({ PersonCard: () => null }));

	({ default: AdminPeoplePageComponent } = await import("@/pages/admin/people/people-page"));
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
	const peopleRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/people",
		validateSearch: (search: Record<string, unknown>) => ({
			q: stringParam(search.q),
			page: numberParam(search.page),
		}),
		component: AdminPeoplePageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([peopleRoute]),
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

describe("admin people page ?q= resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/people?q=anna");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("people search");
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/people?q=external");
		});

		for (let tick = 0; tick < 100 && requests.at(-1)?.search !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedSearch = requests.at(-1)?.search;

		await act(async () => {
			await sleep(500);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedSearch).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/people");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("people search");
		await act(async () => {
			await sleep(500);
		});
		const { attempts } = track(router);

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(500);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.search).toBe("typed");
		expect(attempts).toHaveLength(1);
	});

	test("the search input follows an external ?q= change", async () => {
		const router = createProbeRouter("/admin/people?q=anna");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("people search");

		act(() => {
			router.history.push("/admin/people?q=external");
		});

		await waitFor(() => expect((input as HTMLInputElement).value).toBe("external"));
	});
});
