import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { cloneElement, type ReactElement, type ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Player settings contract: one tabbed panel on every viewport, all controls
 * reachable from their tab, and the same Escape/outside dismissal as other
 * Base UI dialogs in the player.
 */

ensureDom();
overwriteGetLocale(() => "en");

const onQualityChange = mock();
const setPlaybackRate = mock();
const updatePreferences = mock();
const navigate = mock();
const replayRecap = mock();
let hasRecapMarker = false;
const versions = [
	{
		id: "file-1",
		edition: "Director's cut",
		qualityTag: "1080p",
		source: "BluRay",
		isDefault: true,
		fileName: "movie.mkv",
		size: 10,
		libraryId: "lib-1",
	},
	{
		id: "file-2",
		edition: "Theatrical",
		qualityTag: "720p",
		source: "Web",
		isDefault: false,
		fileName: "movie-720.mkv",
		size: 20,
		libraryId: "lib-1",
	},
];

const DIRECTORS_CUT = /Director's cut/;

function MockSubtitleDelayControl({ className }: { className?: string }) {
	return <div data-testid="subtitle-delay" className={className} />;
}

function MockPlayerShortcutsDialog() {
	return null;
}

function MockTooltip({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

function MockTooltipContent({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

function MockTooltipTrigger({
	children,
	render,
	className,
}: {
	children?: ReactNode;
	render?: ReactElement<Record<string, unknown>>;
	className?: string;
}) {
	if (render) return cloneElement(render, { ...render.props, className }, children);

	return (
		<button type="button" className={className}>
			{children}
		</button>
	);
}

await mock.module("@/components/ui/tooltip", () => ({
	Tooltip: MockTooltip,
	TooltipContent: MockTooltipContent,
	TooltipTrigger: MockTooltipTrigger,
}));

const routerModule = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...routerModule,
	useNavigate: () => navigate,
	useSearch: () => ({}),
}));

await mock.module("@/client/hooks/use-current-profile", () => ({
	// `use-viewer` (pulled in transitively) imports the query options too;
	// mirror the real shape (`authKeys.me()`, 5-minute staleTime) without network.
	currentProfileQueryOptions: () => ({
		queryKey: ["auth", "me"] as const,
		queryFn: () => Promise.resolve({ user: { id: "user-1" }, profile: { id: "profile-1" } }),
		staleTime: 300_000,
		retry: (failureCount: number) => failureCount < 1,
	}),
	useCurrentUser: () => ({ profile: { id: "profile-1" } }),
}));

await mock.module("@/client/hooks/use-media", () => ({
	useMediaFilesByEpisode: () => ({ data: versions }),
	useMediaFilesByMetadata: () => ({ data: [] }),
}));

// Rows carry only libraryId; the component resolves names from the library catalog.
await mock.module("@/client/hooks/use-libraries", () => ({
	useLibraryLookup: () => ({
		library: (id: string) => (id === "lib-1" ? { id: "lib-1", name: "Movies", type: "movies" } : undefined),
		isLoading: false,
	}),
}));

await mock.module("@/client/hooks/use-profile-preferences", () => ({
	useProfilePreferences: () => ({
		preferences: { autoplay: false, autoSkipIntro: false },
		updatePreferences,
		isSaving: false,
	}),
	// Imported transitively by the player controller; never invoked here.
	writeProfilePreferencesPatch: () => Promise.resolve({ autoplay: false, autoSkipIntro: false }),
}));

const playerContextModule = await import("@/pages/player/player-context");
await mock.module("@/pages/player/player-context", () => ({
	...playerContextModule,
	usePlayerActions: () => ({ setPlaybackRate }),
	usePlayerInfo: () => ({ episodeId: "ep-1", metadataId: null, mediaFileId: "file-1", chapters: [] }),
	usePlayerMarkers: () => ({
		markers: hasRecapMarker ? [{ id: "recap-1", mediaFileId: "file-1", type: "recap" }] : [],
		activeMarker: null,
		skipActiveMarker: mock(),
		replayRecap,
	}),
	usePlayerSettings: () => ({ maxBitrate: undefined, onQualityChange }),
	usePlayerVolume: () => ({ playbackRate: 1 }),
}));

await mock.module("@/pages/player/components/player-subtitle-delay-control", () => ({
	SubtitleDelayControl: MockSubtitleDelayControl,
}));

await mock.module("@/pages/player/components/player-shortcuts-dialog", () => ({
	PlayerShortcutsDialog: MockPlayerShortcutsDialog,
}));

const { act, cleanup, fireEvent, render, within } = await import("@testing-library/react");
const { PlayerSettingsMenu } = await import("@/pages/player/components/player-settings-menu");

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	onQualityChange.mockClear();
	setPlaybackRate.mockClear();
	updatePreferences.mockClear();
	navigate.mockClear();
	replayRecap.mockClear();
	hasRecapMarker = false;
});

afterEach(cleanup);

afterAll(() => {
	overwriteGetLocale(() => "en");
	unregisterDom();
});

function renderSettings(onOpenEqualizer = mock(), onOpenShortcuts = mock()) {
	return render(
		<PlayerSettingsMenu
			onOpenEqualizer={onOpenEqualizer}
			onOpenShortcuts={onOpenShortcuts}
			shortcutsDisabled={false}
			onShortcutsDisabledChange={mock()}
		/>,
	);
}

async function openSettings(view: ReturnType<typeof renderSettings>) {
	const trigger = view.getByRole("button", { name: "Playback settings" });
	await act(async () => {
		fireEvent.click(trigger);
		await Promise.resolve();
	});
	const dialog = view.getByRole("dialog");
	expect(dialog).toBeTruthy();

	return dialog;
}

async function switchTab(dialog: HTMLElement, name: string) {
	await act(async () => {
		fireEvent.click(within(dialog).getByRole("tab", { name }));
		await Promise.resolve();
	});
}

describe("player settings tabs", () => {
	test("opens on Playback with the playback controls and no giant scroll", async () => {
		const view = renderSettings();
		const dialog = await openSettings(view);
		const panel = within(dialog);

		expect(panel.getByRole("tab", { name: "Playback" }).getAttribute("aria-selected")).toBe("true");
		expect(panel.getByText("Video version (2)")).toBeTruthy();
		expect(panel.getByRole("button", { name: DIRECTORS_CUT })).toBeTruthy();
		expect(panel.getByText("Quality · Auto")).toBeTruthy();
		for (const quality of ["Auto", "High", "HD", "Saver"]) expect(panel.getByRole("button", { name: quality })).toBeTruthy();
		expect(panel.getByLabelText("Playback speed: 1×")).toBeTruthy();
		expect(panel.queryByText("Frame step: , / . (while paused)")).toBeNull();
		expect(panel.queryByText("Fit (no cropping)")).toBeNull();
		expect(panel.queryByText("10s per press")).toBeNull();

		// Inactive panels are not mounted, so only one section scrolls.
		expect(panel.queryByText("Audio delay")).toBeNull();
		expect(panel.queryByText("Keyboard shortcuts enabled")).toBeNull();
	});

	test("shows only the active section when switching tabs and resets on close", async () => {
		const view = renderSettings();
		let dialog = await openSettings(view);

		await switchTab(dialog, "Audio & subtitles");
		expect(within(dialog).getByText("Audio delay")).toBeTruthy();
		expect(within(dialog).getByTestId("subtitle-delay")).toBeTruthy();
		expect(within(dialog).queryByText("Quality · Auto")).toBeNull();

		await switchTab(dialog, "Display");
		expect(within(dialog).getByText("Scrub preview")).toBeTruthy();
		expect(within(dialog).getByText("Time labels")).toBeTruthy();
		expect(within(dialog).getByText("Fit (no cropping)")).toBeTruthy();
		expect(within(dialog).queryByText("Audio delay")).toBeNull();

		await switchTab(dialog, "Behavior");
		expect(within(dialog).getByText("Frame step: , / . (while paused)")).toBeTruthy();
		expect(within(dialog).getByText("10s per press")).toBeTruthy();
		expect(within(dialog).getByText("Autoplay the next episode")).toBeTruthy();
		expect(within(dialog).getByText("Automatically skip the intro")).toBeTruthy();
		expect(within(dialog).getByRole("button", { name: "Audio equalizer" })).toBeTruthy();
		expect(within(dialog).getByText("Keyboard shortcuts enabled")).toBeTruthy();
		expect(within(dialog).getByText("Keyboard shortcuts")).toBeTruthy();

		await act(async () => {
			fireEvent.keyDown(document, { key: "Escape" });
			await Promise.resolve();
		});
		expect(view.queryByRole("dialog")).toBeNull();

		dialog = await openSettings(view);
		expect(within(dialog).getByRole("tab", { name: "Playback" }).getAttribute("aria-selected")).toBe("true");
	});

	test("keeps every control functional from its tab", async () => {
		const view = renderSettings();
		const dialog = await openSettings(view);
		const panel = within(dialog);

		await act(async () => {
			fireEvent.click(panel.getByRole("button", { name: "High" }));
			fireEvent.change(panel.getByLabelText("Playback speed: 1×"), { target: { value: "1.5" } });
			await Promise.resolve();
		});
		expect(onQualityChange).toHaveBeenCalledWith(5000);
		expect(setPlaybackRate).toHaveBeenCalledWith(1.5);

		await switchTab(dialog, "Behavior");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Seek 30 seconds back / forward" }));
			await Promise.resolve();
		});
		expect(localStorage.getItem("reelvault:player:seekStep")).toBe("30");

		await switchTab(dialog, "Display");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Elapsed time" }));
			await Promise.resolve();
		});
		expect(localStorage.getItem("reelvault:player:timeLabels")).toContain("elapsed");

		await switchTab(dialog, "Behavior");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Autoplay the next episode" }));
			await Promise.resolve();
		});
		expect(updatePreferences).toHaveBeenCalledWith({ autoplay: true });
	});

	test("closes on Escape and outside click, restoring the trigger", async () => {
		const view = renderSettings();
		const dialog = await openSettings(view);

		await act(async () => {
			fireEvent.keyDown(dialog, { key: "Escape" });
			await Promise.resolve();
		});
		expect(view.queryByRole("dialog")).toBeNull();
		expect(document.activeElement).toBe(view.getByRole("button", { name: "Playback settings" }));

		await openSettings(view);
		await act(async () => {
			fireEvent.pointerDown(document.body, { button: 0 });
			fireEvent.pointerUp(document.body, { button: 0 });
			fireEvent.click(document.body, { detail: 1 });
			await Promise.resolve();
		});
		expect(view.queryByRole("dialog")).toBeNull();
	});

	test("uses touch-sized tabs and a bottom sheet with safe-area padding on phones", async () => {
		const view = renderSettings();
		const dialog = await openSettings(view);

		expect(dialog.className).toContain("max-sm:overflow-hidden");
		expect(dialog.className).toContain("env(safe-area-inset-bottom)");
		const tabsList = within(dialog).getByRole("tablist");
		expect(tabsList.className).toContain("grid-cols-2");
		for (const tab of within(tabsList).getAllByRole("tab")) expect(tab.className).toContain("min-h-11");
	});

	test("hides Play recap when this file has no recap marker", async () => {
		const view = renderSettings();
		const dialog = await openSettings(view);
		await switchTab(dialog, "Behavior");

		expect(within(dialog).queryByRole("button", { name: "Play recap" })).toBeNull();
	});

	test("offers a named, keyboard-reachable Play recap action that replays and closes the menu", async () => {
		hasRecapMarker = true;
		const view = renderSettings();
		const dialog = await openSettings(view);
		await switchTab(dialog, "Behavior");

		const replayButton = within(dialog).getByRole("button", { name: "Play recap" });
		expect(replayButton.tagName).toBe("BUTTON");
		expect(replayButton.textContent).toContain("Play recap");

		await act(async () => {
			replayButton.focus();
			fireEvent.click(replayButton);
			await Promise.resolve();
		});
		expect(replayRecap).toHaveBeenCalledTimes(1);
		expect(view.queryByRole("dialog")).toBeNull();
	});
});
