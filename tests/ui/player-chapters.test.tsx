import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Chapters are rendered from the server's playback-order list: ticks and a label
 * on the bar, prev/next controls in the footer, and a jump list in the drawer.
 */
ensureDom();
overwriteGetLocale(() => "en");

const JUMP_CHAPTER_NAME = /Jump to chapter/;

const state = {
	chapters: [
		{ id: "c1", title: "Cold open", startSeconds: 0, endSeconds: 30, index: 0 },
		{ id: "c2", title: null, startSeconds: 30, endSeconds: 90, index: 1 },
		{ id: "c3", title: "Credits", startSeconds: 90, endSeconds: 120, index: 2 },
	] as MediaFileChapter[],
	currentTime: 40,
	seek: mock((_time: number) => Promise.resolve()),
};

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

await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerInfo: () => ({ duration: 120, mediaFileId: "file-1", metadataId: "meta-1", chapters: state.chapters }),
	usePlayerTime: () => ({ currentTime: state.currentTime, finishTime: "12:00" }),
	usePlayerActions: () => ({ seek: state.seek }),
	usePlayerMarkers: () => ({ markers: [], activeMarker: null, skipActiveMarker: mock() }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [], transcodedRanges: [], transcodeProgressPercent: null }),
}));

await mock.module("@/pages/player/hooks/use-player-trickplay", () => ({
	usePlayerTrickplay: () => ({ getThumbnailAt: () => ({ found: false }), markSpriteUnavailable: mock() }),
	useTrickplayPrefetch: () => ({ prefetch: mock(), cancel: mock() }),
}));
await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useSeekStep: () => 15,
	useChapterThumbnailInterval: () => 10,
	usePreviewMode: () => "filmstrip",
	useTimeLabels: () => ({ elapsed: true, remaining: false, total: true, end: true }),
}));
await mock.module("@/pages/player/hooks/use-display-refresh-rate", () => ({ useDisplayRefreshRate: () => undefined }));

const { act, cleanup, fireEvent, render, within } = await import("@testing-library/react");
const { PlayerProgressBar } = await import("@/pages/player/components/player-progress-bar");
const { PlayerChapterControls } = await import("@/pages/player/components/player-chapter-controls");
const { PlayerChaptersDrawer } = await import("@/pages/player/components/player-chapters-drawer");

afterEach(() => {
	cleanup();
	state.chapters = [
		{ id: "c1", title: "Cold open", startSeconds: 0, endSeconds: 30, index: 0 },
		{ id: "c2", title: null, startSeconds: 30, endSeconds: 90, index: 1 },
		{ id: "c3", title: "Credits", startSeconds: 90, endSeconds: 120, index: 2 },
	];
	state.currentTime = 40;
	state.seek.mockClear();
});

afterAll(async () => {
	await act(async () => {
		// Flush pending scheduler work before the DOM globals are removed.
	});
	cleanup();
	unregisterDom();
});

describe("chapters on the progress bar", () => {
	test("chapter ticks and the current chapter label follow the playback order", () => {
		const view = render(<PlayerProgressBar />);
		const ticks = view.container.querySelectorAll("[data-player-chapter-tick]");

		expect(ticks.length).toBe(3);
		expect([...ticks].map((tick) => tick.getAttribute("title"))).toEqual(["Cold open · 00:00", "Chapter 2 · 00:30", "Credits · 01:30"]);
		expect(view.container.textContent).toContain("Chapter: Chapter 2");
		view.unmount();
	});

	test("without chapters there is no chapter UI", () => {
		state.chapters = [];
		const view = render(<PlayerProgressBar />);

		expect(view.container.querySelectorAll("[data-player-chapter-tick]").length).toBe(0);
		expect(view.container.textContent).not.toContain("Chapter:");
		view.unmount();
	});
});

describe("chapter controls", () => {
	test("prev and next jump to chapter boundaries", () => {
		const view = render(<PlayerChapterControls />);
		const buttons = within(view.container);

		// Boundary values are owned by tests/player-chapters.test.ts; this checks
		// only that each control is wired to seek.
		fireEvent.click(buttons.getByRole("button", { name: "Previous chapter" }));
		expect(state.seek).toHaveBeenCalled();

		fireEvent.click(buttons.getByRole("button", { name: "Next chapter" }));
		expect(state.seek).toHaveBeenCalledTimes(2);
		view.unmount();
	});

	test("disabled at the first and last boundary, hidden without chapters", () => {
		state.currentTime = 0;
		const first = render(<PlayerChapterControls />);
		expect(within(first.container).getByRole("button", { name: "Previous chapter" }).hasAttribute("disabled")).toBe(true);
		first.unmount();

		state.currentTime = 100;
		const last = render(<PlayerChapterControls />);
		expect(within(last.container).getByRole("button", { name: "Next chapter" }).hasAttribute("disabled")).toBe(true);
		last.unmount();

		state.chapters = [];
		const none = render(<PlayerChapterControls />);
		expect(none.container.querySelectorAll("button").length).toBe(0);
		none.unmount();
	});
});

describe("chapter list", () => {
	test("lists chapters in server order and jumps to the selected start", async () => {
		const view = render(<PlayerChaptersDrawer />);
		fireEvent.click(within(view.container).getByRole("button", { name: "Chapters" }));

		const buttons = await within(document.body).findAllByRole("button", { name: JUMP_CHAPTER_NAME });
		expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
			"Jump to chapter 1",
			"Jump to chapter 2",
			"Jump to chapter 3",
		]);
		fireEvent.click(buttons[1] as HTMLButtonElement);
		expect(state.seek).toHaveBeenCalled();
		view.unmount();
	});

	test("the trigger is hidden when the file has no chapters", () => {
		state.chapters = [];
		const view = render(<PlayerChaptersDrawer />);
		expect(within(view.container).queryByRole("button", { name: "Chapters" })).toBeNull();
		view.unmount();
	});
});
