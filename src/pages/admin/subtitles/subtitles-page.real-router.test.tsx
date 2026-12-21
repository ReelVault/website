import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";

import type AdminSubtitlesPageType from "@/pages/admin/subtitles/subtitles-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * With a real router: an external change of `?q=` must resync the subtitles
 * search input and prime the data request at once, without the debounced
 * write-back first reverting the URL to the previous query (the admin twin
 * of the web-browse resync fix). The data hooks are mocked; the captured
 * request is the observable results side, navigate attempts and resolved
 * URLs the URL side.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const requests: Array<{ q: string }> = [];
const noop = () => Promise.resolve();

const EMBEDDED_NAME = /Embedded/;

let AdminSubtitlesPageComponent: typeof AdminSubtitlesPageType;

beforeAll(async () => {
	const subtitleHooks = await import("@/client/hooks/use-admin-subtitles");
	await mock.module("@/client/hooks/use-admin-subtitles", () => ({
		...subtitleHooks,
		useAdminSubtitles: (...args: unknown[]) => {
			const filters = args[2] as { q?: string } | undefined;
			// Only the main list call carries a `q` filter; the embedded /
			// external counter calls pass type-only filters.
			if (filters && "q" in filters) requests.push({ q: filters.q ?? "" });

			return {
				data: {
					data: [
						{
							id: "sub-1",
							label: "Polish subs",
							language: "pl",
							format: "srt",
							type: "external",
							isDefault: false,
							isForced: false,
							mediaFileId: "file-12345678",
						},
					],
					total: 1,
					totalPages: 1,
				},
				isLoading: false,
				error: null,
				refetch: noop,
			};
		},
		useAdminSubtitleProviders: () => ({ data: undefined }),
		useAdminDeleteSubtitle: () => ({ mutateAsync: noop }),
		useBulkDeleteSubtitles: () => ({ isPending: false, mutateAsync: noop }),
	}));

	({ default: AdminSubtitlesPageComponent } = await import("@/pages/admin/subtitles/subtitles-page"));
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
	if (typeof value === "number" && Number.isFinite(value)) return value;

	return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const subtitlesRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/subtitles/",
		validateSearch: (search: Record<string, unknown>) => ({
			q: stringParam(search.q),
			page: numberParam(search.page),
			type: stringParam(search.type),
			language: stringParam(search.language),
			sort: stringParam(search.sort),
		}),
		component: AdminSubtitlesPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([subtitlesRoute]),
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

describe("admin subtitles page ?q= resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/subtitles/?q=anna");
		const view = render(<RouterProvider router={router} />);
		await view.findByPlaceholderText("Search subtitles…");
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/subtitles/?q=external");
		});

		// Priming check on macrotask ticks, still below the 300 ms debounce.
		for (let tick = 0; tick < 60 && requests.at(-1)?.q !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedQ = requests.at(-1)?.q;

		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedQ).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/subtitles/");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByPlaceholderText("Search subtitles…");
		await act(async () => {
			await sleep(400);
		});
		const { attempts } = track(router);

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.q).toBe("typed");
		expect(attempts).toHaveLength(1);
	});

	test("the search input follows an external ?q= change", async () => {
		const router = createProbeRouter("/admin/subtitles/?q=anna");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByPlaceholderText("Search subtitles…");

		act(() => {
			router.history.push("/admin/subtitles/?q=external");
		});

		await waitFor(() => expect((input as HTMLInputElement).value).toBe("external"));
	});

	test("typing a new query clears the selection from the previous result set", async () => {
		const router = createProbeRouter("/admin/subtitles/");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByPlaceholderText("Search subtitles…");

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.change(input, { target: { value: "other" } });

		// Cleared in the input event itself, before the debounce settles.
		expect(view.queryByText("1 selected")).toBeNull();
	});

	test("changing the type filter clears the selection", async () => {
		const router = createProbeRouter("/admin/subtitles/");
		const view = render(<RouterProvider router={router} />);
		await view.findByPlaceholderText("Search subtitles…");

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.click(await view.findByRole("button", { name: EMBEDDED_NAME }));
		expect(view.queryByText("1 selected")).toBeNull();
	});

	test("an external ?type= change clears the selection, a page change keeps it", async () => {
		const router = createProbeRouter("/admin/subtitles/");
		const view = render(<RouterProvider router={router} />);
		await view.findByPlaceholderText("Search subtitles…");

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		act(() => {
			router.history.push("/admin/subtitles/?page=2");
		});
		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("page=2");
		});
		await act(async () => {
			await sleep(0);
		});
		expect(view.getByText("1 selected")).toBeTruthy();

		act(() => {
			router.history.push("/admin/subtitles/?type=embedded");
		});
		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("type=embedded");
		});
		await waitFor(() => {
			expect(view.queryByText("1 selected")).toBeNull();
		});
	});
});
