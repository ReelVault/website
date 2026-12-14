import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { Permission } from "@reelvault/sdk";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import type { Viewer } from "@/client/hooks/use-viewer";
import type AdminMediaPageType from "@/pages/admin/media/media-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * With a real router: an external change of `?q=` must resync the media
 * search input and prime the data request at once, without the debounced
 * write-back first reverting the URL to the previous query (the admin
 * twin of the web-browse resync fix). The data hooks are mocked; the
 * captured request is the observable results side, navigate attempts and
 * resolved URLs the URL side.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { viewerKeys } = await import("@/client/utils/query-keys");

const requests: Array<{ fileName?: string }> = [];
const noop = () => Promise.resolve();
const noopVoid = () => undefined;

let AdminMediaPageComponent: typeof AdminMediaPageType;

const SHOW_ALL_LIBRARIES_NAME = /Show all libraries/;

function TestMediaList({ isLoading }: { isLoading?: boolean }) {
	return <div data-testid="media-list" data-loading={isLoading ? "true" : "false"} />;
}

let mediaError: Error | null = null;
let mediaHasData = true;
let mediaIsFetching = false;
let mediaIsPlaceholderData = false;

function TestMediaSearchSortBar(props: {
	searchQuery?: string;
	onSearchChange?: (value: string) => void;
	onSortChange?: (value: string | null) => void;
}) {
	return (
		<div>
			<input
				aria-label="media search"
				value={props.searchQuery ?? ""}
				onChange={(event) => props.onSearchChange?.(event.currentTarget.value)}
			/>
			<button type="button" onClick={() => props.onSortChange?.("fileName:asc")}>
				change sort
			</button>
		</div>
	);
}

beforeAll(async () => {
	const mediaHooks = await import("@/client/hooks/use-admin-media");
	await mock.module("@/client/hooks/use-admin-media", () => ({
		...mediaHooks,
		useAdminMediaFiles: (params: { fileName?: string }) => {
			requests.push({ fileName: params.fileName });

			return {
				mediaFiles: [{ id: "file-1", episodeId: null }],
				total: 1,
				totalPages: 1,
				hasData: mediaHasData,
				isLoading: false,
				isFetching: mediaIsFetching,
				isPlaceholderData: mediaIsPlaceholderData,
				error: mediaError,
				refetch: noop,
				deletingIds: new Set<string>(),
				deleteMediaFile: noopVoid,
			};
		},
		useAdminRefreshAllMediaFiles: () => ({ refreshAllMediaFiles: noop, isRefreshingAll: false }),
		useBulkDeleteMediaFiles: () => ({
			isPending: false,
			streamBlock: null,
			deleteItems: noopVoid,
			confirmStreamBlock: noopVoid,
			dismissStreamBlock: noopVoid,
		}),
		useBulkRefreshMediaFiles: () => ({ isPending: false, mutateAsync: noop }),
	}));

	const stats = await import("@/client/hooks/use-admin-stats");
	await mock.module("@/client/hooks/use-admin-stats", () => ({ ...stats, useAdminStats: () => ({ data: undefined }) }));

	const trickplay = await import("@/client/hooks/use-admin-trickplay");
	await mock.module("@/client/hooks/use-admin-trickplay", () => ({
		...trickplay,
		useDeleteTrickplayMany: () => ({ isPending: false, mutateAsync: noop }),
	}));

	const episodes = await import("@/client/hooks/use-episodes");
	await mock.module("@/client/hooks/use-episodes", () => ({
		...episodes,
		useBulkRefreshEpisodes: () => ({ isPending: false, mutateAsync: noop }),
	}));

	await mock.module("@/pages/admin/media/components/media-list", () => ({ MediaList: TestMediaList }));
	await mock.module("@/pages/admin/media/components/media-stats", () => ({ MediaStats: () => null }));
	await mock.module("@/pages/admin/media/components/media-search-sort-bar", () => ({
		MediaSearchSortBar: TestMediaSearchSortBar,
	}));
	await mock.module("@/pages/admin/media/components/trickplay-delete-description", () => ({ TrickplayDeleteDescription: () => null }));

	({ default: AdminMediaPageComponent } = await import("@/pages/admin/media/media-page"));
});

afterEach(() => {
	cleanup();
	requests.length = 0;
	mediaError = null;
	mediaHasData = true;
	mediaIsFetching = false;
	mediaIsPlaceholderData = false;
});
registerDomSuite(() => mock.restore());

function bootstrapFor(granted: Permission[]): Viewer {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true, cast: false, discovery: false },
		},
		setup: { required: false, tokenRequired: false, next: "app" },
		session: {
			user: {
				id: "viewer-1",
				name: "Viewer",
				email: "viewer@example.com",
				emailVerified: true,
				image: null,
				role: "admin",
				twoFactorEnabled: false,
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			},
			profile: null,
			permissions: granted,
			capabilities: { trickplay: true, downloads: true, cast: false, discovery: false },
			profileSelectionRequired: false,
		},
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
	};
}

function stringParam(value: unknown): string | undefined {
	return typeof value === "string" && value !== "" ? value : undefined;
}

function numberParam(value: unknown): number | undefined {
	if (typeof value === "number" && Number.isFinite(value)) return value;

	return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const mediaRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/media/",
		validateSearch: (search: Record<string, unknown>) => ({
			q: stringParam(search.q),
			sort: stringParam(search.sort),
			page: numberParam(search.page),
			libraryId: stringParam(search.libraryId),
		}),
		component: AdminMediaPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([mediaRoute]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

function renderPage(router: ReturnType<typeof createProbeRouter>) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(viewerKeys.viewer(), bootstrapFor(["admin.access", "media.manage"]));

	return render(
		<QueryClientProvider client={client}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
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

describe("admin media page ?q= resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/media/?q=anna");
		const view = renderPage(router);
		await view.findByLabelText("media search");
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/media/?q=external");
		});

		for (let tick = 0; tick < 100 && requests.at(-1)?.fileName !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedFileName = requests.at(-1)?.fileName;

		await act(async () => {
			await sleep(600);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedFileName).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/media/");
		const view = renderPage(router);
		const input = await view.findByLabelText("media search");
		await act(async () => {
			await sleep(600);
		});
		const { attempts } = track(router);

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(600);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.fileName).toBe("typed");
		expect(attempts).toHaveLength(1);
	});

	test("the search input follows an external ?q= change", async () => {
		const router = createProbeRouter("/admin/media/?q=anna");
		const view = renderPage(router);
		const input = await view.findByLabelText("media search");

		act(() => {
			router.history.push("/admin/media/?q=external");
		});

		await waitFor(() => expect((input as HTMLInputElement).value).toBe("external"));
	});

	test("typing a new query clears the selection from the previous result set", async () => {
		const router = createProbeRouter("/admin/media/");
		const view = renderPage(router);
		const input = await view.findByLabelText("media search");

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.change(input, { target: { value: "other" } });

		// Cleared in the input event itself, before the debounce settles.
		expect(view.queryByText("1 selected")).toBeNull();
	});

	test("changing the sort or clearing the library filter clears the selection", async () => {
		const router = createProbeRouter("/admin/media/?libraryId=library-1");
		const view = renderPage(router);
		await view.findByLabelText("media search");

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.click(await view.findByRole("button", { name: "change sort" }));
		expect(view.queryByText("1 selected")).toBeNull();

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		fireEvent.click(await view.findByRole("button", { name: SHOW_ALL_LIBRARIES_NAME }));
		expect(view.queryByText("1 selected")).toBeNull();
	});

	test("an external ?sort= change clears the selection, a page change keeps it", async () => {
		const router = createProbeRouter("/admin/media/");
		const view = renderPage(router);
		await view.findByLabelText("media search");

		fireEvent.click(await view.findByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByText("1 selected")).toBeTruthy();

		act(() => {
			router.history.push("/admin/media/?page=2");
		});
		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("page=2");
		});
		await act(async () => {
			await sleep(0);
		});
		expect(view.getByText("1 selected")).toBeTruthy();

		act(() => {
			router.history.push("/admin/media/?sort=fileName:asc");
		});
		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("sort=fileName");
		});
		await waitFor(() => {
			expect(view.queryByText("1 selected")).toBeNull();
		});
	});

	// A background refetch after a scan (or a stale remount) must keep the
	// cached grid: only a failed read without data is the error screen, and
	// only a placeholder page (not a same-key refetch) reports loading.
	test("a failed refetch with cached data keeps the grid and shows no skeleton", async () => {
		mediaError = new Error("refetch failed");
		mediaIsFetching = true;
		const router = createProbeRouter("/admin/media/");
		const view = renderPage(router);

		const list = await view.findByTestId("media-list");
		expect(list.getAttribute("data-loading")).toBe("false");
		expect(view.queryByText("Could not load data")).toBeNull();
	});
});
