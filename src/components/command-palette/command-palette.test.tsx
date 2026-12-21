import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { noopCleanup } from "@/lib/detach";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The palette renders only server-provided commands and supports keyboard selection. */
ensureDom();

const { act, cleanup, fireEvent, render, screen } = await import("@testing-library/react");

const DASHBOARD_OPTION = /Dashboard/;
const SEARCH_OPTION = /Search for/;
const CATALOG_OPTION = /Search the catalog/;
const RANDOM_OPTION = /Random unwatched/;
const WATCHED_OPTION = /Mark current title as watched/;
const UNWATCHED_OPTION = /Mark current title as unwatched/;
const DOWNLOADS_OPTION = /Downloads/;

let palettePathname = "/dashboard";
let paletteSuggestionFileId: string | null = null;
const navigate = mock((_options: unknown) => Promise.resolve());
const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	useLocation: (options?: { select?: (location: { pathname: string }) => unknown }) =>
		options?.select ? options.select({ pathname: palettePathname }) : { pathname: palettePathname },
	useNavigate: () => navigate,
}));

let paletteNavigation: unknown = null;

const viewerHooks = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewerHooks,
	useViewer: () => ({ navigation: paletteNavigation, session: { id: "session-1" } }),
}));

const currentProfileHooks = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...currentProfileHooks,
	useCurrentUser: () => ({
		user: { id: "session-1" },
		profile: null,
		isLoading: false,
		isFetching: false,
		isError: false,
		error: null,
		refetch: () => Promise.resolve(),
		isAuthenticated: true,
	}),
}));

let librariesPending = false;
const librariesHooks = await import("@/client/hooks/use-libraries");
await mock.module("@/client/hooks/use-libraries", () => ({
	...librariesHooks,
	useLibrariesQuery: () => ({ data: librariesPending ? undefined : { data: [] }, isPending: librariesPending }),
}));

const profileHooks = await import("@/client/hooks/use-profile-preferences");
await mock.module("@/client/hooks/use-profile-preferences", () => ({
	...profileHooks,
	useHiddenPages: () => new Set<string>(),
}));

const navbarHooks = await import("@/components/navbar/use-navbar-entries");
await mock.module("@/components/navbar/use-navbar-entries", () => ({
	...navbarHooks,
	useVisibleNavbarLinks: () => [{ href: "/dashboard", label: "Dashboard" }],
}));

const libraryOrderHooks = await import("@/client/hooks/use-library-order");
await mock.module("@/client/hooks/use-library-order", () => ({
	...libraryOrderHooks,
	useLibraryOrder: () => ({ profileId: "profile-1", ids: [] }),
}));

const libraryPrefsHooks = await import("@/client/hooks/use-library-view-preferences");
await mock.module("@/client/hooks/use-library-view-preferences", () => ({
	...libraryPrefsHooks,
	useLibraryViewPreferences: () => ({
		view: "grid",
		cardSize: "normal",
		defaultFilters: { type: "all", genreIds: [], sortBy: "title", sortOrder: "asc" },
	}),
}));

const playbackHooks = await import("@/client/hooks/use-me-playback");
await mock.module("@/client/hooks/use-me-playback", () => ({
	...playbackHooks,
	usePlaybackSuggestion: () => ({ data: { suggestion: paletteSuggestionFileId ? { mediaFileId: paletteSuggestionFileId } : null } }),
	usePlaybackMutations: () => ({ setWatchState: mock() }),
}));

const playerBridge = await import("@/utils/player-command-bridge");
await mock.module("@/utils/player-command-bridge", () => ({
	...playerBridge,
	getPlayerPaletteCommands: () => null,
	subscribePlayerPaletteCommands: () => noopCleanup,
}));

const CommandPalette = (await import("@/components/command-palette/command-palette")).default;
const { CommandPaletteLauncher } = await import("@/components/command-palette/command-palette-launcher");
const { setCommandPaletteOpen } = await import("@/utils/command-palette-store");
const { closeRandomPick, getRandomPickRequest } = await import("@/utils/random-pick-bridge");

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeAll(() => {
	client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
	cleanup();
	setCommandPaletteOpen(false);
	closeRandomPick();
	navigate.mockClear();
	palettePathname = "/dashboard";
	paletteSuggestionFileId = null;
	paletteNavigation = null;
	librariesPending = false;
});

afterAll(() => {
	unregisterDom();
});

describe("command palette interaction", () => {
	test("typing filters commands, Enter runs the selected one", async () => {
		render(<CommandPalette open />, { wrapper });
		const input = await screen.findByRole("combobox");

		act(() => {
			fireEvent.change(input, { target: { value: "dashboard" } });
		});
		expect(screen.getByRole("option", { name: DASHBOARD_OPTION })).toBeDefined();
		expect(screen.queryByRole("option", { name: CATALOG_OPTION })).toBeNull();

		act(() => {
			fireEvent.keyDown(input, { key: "Enter" });
		});
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
	});

	test("the random command asks for one unwatched pick instead of navigating", async () => {
		render(<CommandPalette open />, { wrapper });
		const input = await screen.findByRole("combobox");

		act(() => {
			fireEvent.change(input, { target: { value: "random" } });
		});
		const option = screen.getByRole("option", { name: RANDOM_OPTION });
		expect(option).toBeDefined();

		act(() => {
			fireEvent.click(option);
		});
		expect(getRandomPickRequest()).toEqual({ unwatched: true });
		expect(navigate).not.toHaveBeenCalled();
	});

	test("Ctrl+K opens the palette for an authenticated session", async () => {
		render(<CommandPaletteLauncher />);

		act(() => {
			fireEvent.keyDown(window, { key: "k", ctrlKey: true });
		});
		expect(await screen.findByRole("combobox")).toBeDefined();
	});

	test("arrow keys move selection and an unmatched query keeps the search jump", async () => {
		render(<CommandPalette open />, { wrapper });
		const input = await screen.findByRole("combobox");

		act(() => {
			fireEvent.keyDown(input, { key: "ArrowDown" });
			fireEvent.keyDown(input, { key: "ArrowUp" });
		});
		expect(screen.getByRole("combobox")).toBeDefined();

		act(() => {
			fireEvent.change(input, { target: { value: "zzzzz-no-command" } });
		});
		// The typed query still offers a server search jump, but no other command matches.
		expect(screen.queryByRole("option", { name: DASHBOARD_OPTION })).toBeNull();
		expect(screen.getByRole("option", { name: SEARCH_OPTION })).toBeDefined();
	});

	test("arrow navigation scrolls the newly active option into view", async () => {
		render(<CommandPalette open />, { wrapper });
		const input = await screen.findByRole("combobox");
		const target = screen.getAllByRole("option").at(1);
		expect(target).toBeDefined();
		if (!target) return;

		const scrolledToIds: string[] = [];
		target.scrollIntoView = () => {
			scrolledToIds.push(target.id);
		};

		act(() => {
			fireEvent.keyDown(input, { key: "ArrowDown" });
		});

		expect(input.getAttribute("aria-activedescendant")).toBe(target.id);
		expect(scrolledToIds).toEqual([target.id]);
	});

	test("ASCII Polish keywords find the current-title commands", async () => {
		palettePathname = "/details/title-1";
		paletteSuggestionFileId = "file-1";
		render(<CommandPalette open />, { wrapper });
		const input = await screen.findByRole("combobox");

		act(() => {
			fireEvent.change(input, { target: { value: "ukonczone" } });
		});
		expect(screen.getByRole("option", { name: WATCHED_OPTION })).toBeDefined();

		act(() => {
			fireEvent.change(input, { target: { value: "nieobejrzany" } });
		});
		expect(screen.getByRole("option", { name: UNWATCHED_OPTION })).toBeDefined();
	});

	test("the downloads command follows the server downloads navigation", async () => {
		const inputView = render(<CommandPalette open />);
		const input = await screen.findByRole("combobox");

		act(() => {
			fireEvent.change(input, { target: { value: "downloads" } });
		});
		// Navigation unavailable (null mock): the offline fallback keeps the entry.
		expect(screen.getByRole("option", { name: DOWNLOADS_OPTION })).toBeDefined();
		inputView.unmount();

		paletteNavigation = { admin: [], user: ["my"], hidden: ["downloads"], pluginPages: [] };
		render(<CommandPalette open />);
		const hiddenInput = await screen.findByRole("combobox");

		act(() => {
			fireEvent.change(hiddenInput, { target: { value: "downloads" } });
		});
		expect(screen.queryByRole("option", { name: DOWNLOADS_OPTION })).toBeNull();
	});

	test("shows a loading row in the libraries group while library queries are pending", async () => {
		librariesPending = true;
		render(<CommandPalette open />, { wrapper });
		await screen.findByRole("combobox");

		expect(screen.getByText("Loading…")).toBeDefined();
		expect(screen.getByRole("status").textContent).toContain("Loading…");
	});

	test("options stay out of the tab order while the combobox owns navigation", async () => {
		render(<CommandPalette open />, { wrapper });
		await screen.findByRole("combobox");

		for (const option of screen.getAllByRole("option")) {
			expect(option.getAttribute("tabindex")).toBe("-1");
		}
	});
});
