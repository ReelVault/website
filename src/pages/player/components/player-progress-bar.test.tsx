import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { MediaFileChapter } from "@reelvault/sdk/client";
import { cloneElement, type ReactElement, type ReactNode } from "react";

import type { PreviewMode } from "@/pages/player/utils/player-preview";
import type { TimeLabels } from "@/pages/player/utils/player-time-labels";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Preview modes change how often the sprite under the pointer is replaced. */
ensureDom();
overwriteGetLocale(() => "en");

const defaultLabels: TimeLabels = { elapsed: true, remaining: false, total: true, end: true };
const defaultChapters: MediaFileChapter[] = [
	{ id: "c1", title: "Cold open", startSeconds: 0, endSeconds: 30, index: 0 },
	{ id: "c2", title: null, startSeconds: 30, endSeconds: 90, index: 1 },
	{ id: "c3", title: "Credits", startSeconds: 90, endSeconds: 120, index: 2 },
];

const state = {
	mode: "filmstrip" as PreviewMode,
	duration: 100,
	currentTime: 10,
	chapters: [] as MediaFileChapter[],
	labels: defaultLabels,
	seek: mock((_time: number) => Promise.resolve()),
	prefetch: mock((_time: number) => {
		// Records calls; sprite fetching is covered by the hook test.
	}),
	video: {
		paused: false,
		pause: mock(() => {
			// Mocked native pause.
		}),
		play: mock(() => Promise.resolve()),
	},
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
	usePlayerInfo: () => ({ duration: state.duration, mediaFileId: "file-1", metadataId: "meta-1", chapters: state.chapters }),
	usePlayerTime: () => ({ currentTime: state.currentTime, finishTime: "12:00" }),
	usePlayerActions: () => ({ seek: state.seek, videoRef: { current: state.video } }),
	usePlayerMarkers: () => ({ markers: [], activeMarker: null, skipActiveMarker: mock() }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [], transcodedRanges: [], transcodeProgressPercent: null }),
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useSeekStep: () => 15,
	usePreviewMode: () => state.mode,
	useChapterThumbnailInterval: () => 10,
	useTimeLabels: () => state.labels,
}));

await mock.module("@/pages/player/hooks/use-player-trickplay", () => ({
	usePlayerTrickplay: () => ({
		getThumbnailAt: (time: number) => ({ found: true, url: `/sprite-${Math.floor(time / 10)}.jpg`, x: 0, y: 0, width: 160, height: 90 }),
		getPrefetchFrames: (time: number) =>
			[time - 10, time, time + 10].map((value) => ({ found: true, url: `/sprite-${Math.floor(value / 10)}.jpg` })),
		markSpriteUnavailable: mock(),
	}),
	useTrickplayPrefetch: () => ({ prefetch: state.prefetch, cancel: mock() }),
}));

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");
const { PlayerProgressBar } = await import("@/pages/player/components/player-progress-bar");
const { PlayerAnnouncer } = await import("@/pages/player/components/player-announcer");
const { announcePlayerChange } = await import("@/pages/player/components/player-announcer.store");

const trackRect: DOMRect = {
	left: 0,
	top: 0,
	right: 100,
	bottom: 10,
	width: 100,
	height: 10,
	x: 0,
	y: 0,
	toJSON: () => ({}),
};
HTMLElement.prototype.getBoundingClientRect = () => trackRect;

afterEach(() => {
	cleanup();
	state.mode = "filmstrip";
	state.duration = 100;
	state.currentTime = 10;
	state.chapters = [];
	state.labels = defaultLabels;
	state.seek.mockClear();
	state.prefetch.mockClear();
	state.video.pause.mockClear();
	state.video.play.mockClear();
	state.video.paused = false;
});

afterAll(async () => {
	await act(async () => {
		// Flush pending scheduler work before the DOM globals are removed.
	});
	cleanup();
	unregisterDom();
});

function previewUrl(container: HTMLElement): string {
	const frame = container.querySelector("[data-player-preview-frame]");

	return (frame?.querySelector("div[style]") as HTMLElement | null)?.style.backgroundImage ?? "";
}

function hover(container: HTMLElement, clientX: number, move = false) {
	const track = container.querySelector("[data-player-progress-track]") as HTMLElement;
	fireEvent[move ? "pointerMove" : "pointerEnter"](track, { clientX });
}

describe("trickplay preview modes", () => {
	test("filmstrip follows the cue under the pointer", () => {
		const view = render(<PlayerProgressBar />);

		hover(view.container, 15);
		expect(previewUrl(view.container)).toContain("sprite-1.jpg");

		hover(view.container, 25, true);
		expect(previewUrl(view.container)).toContain("sprite-2.jpg");
		view.unmount();
	});

	test("single keeps the first sprite of a hover", () => {
		state.mode = "single";
		const view = render(<PlayerProgressBar />);

		hover(view.container, 15);
		expect(previewUrl(view.container)).toContain("sprite-1.jpg");

		hover(view.container, 25, true);
		expect(previewUrl(view.container)).toContain("sprite-1.jpg");
		view.unmount();
	});

	test("prefetch only fires when the cue changes", () => {
		state.mode = "prefetch";
		const view = render(<PlayerProgressBar />);

		hover(view.container, 15);
		hover(view.container, 15, true);
		expect(state.prefetch).toHaveBeenCalledTimes(1);

		hover(view.container, 25, true);
		expect(state.prefetch).toHaveBeenCalledTimes(2);
		view.unmount();
	});

	test("pause mode pauses playback during a scrub and resumes afterwards", () => {
		state.mode = "pause";
		const view = render(<PlayerProgressBar />);
		const slider = view.container.querySelector("input[type='range']") as HTMLInputElement;

		fireEvent.pointerDown(slider, { pointerId: 1, clientX: 25 });
		expect(state.video.pause).toHaveBeenCalledTimes(1);

		fireEvent.pointerUp(slider, { pointerId: 1, clientX: 25 });
		expect(state.video.play).toHaveBeenCalledTimes(1);
		view.unmount();
	});

	test("a user pause is not overridden after scrubbing", () => {
		state.mode = "pause";
		state.video.paused = true;
		const view = render(<PlayerProgressBar />);
		const slider = view.container.querySelector("input[type='range']") as HTMLInputElement;

		fireEvent.pointerDown(slider, { pointerId: 1, clientX: 25 });
		fireEvent.pointerUp(slider, { pointerId: 1, clientX: 25 });

		expect(state.video.pause).not.toHaveBeenCalled();
		expect(state.video.play).not.toHaveBeenCalled();
		view.unmount();
	});
});

describe("player-time-labels", () => {
	beforeEach(() => {
		state.duration = 3725;
		state.currentTime = 65;
		state.labels = defaultLabels;
	});

	describe("time labels around the playbar", () => {
		// Default slot text is owned by tests/player-time-labels.test.ts; this file
		// only verifies the rendered slots and their accessible names.
		test("swapping slots changes both visible and accessible labels", () => {
			state.labels = { elapsed: false, remaining: true, total: false, end: false };
			const view = render(<PlayerProgressBar />);
			const accessible = [...view.container.querySelectorAll(".sr-only")].map((node) => node.textContent);

			expect(accessible).toHaveLength(1);
			expect(accessible[0]).toContain("Remaining:");
			expect(view.container.textContent).toContain(accessible[0] ?? "");
			view.unmount();
		});

		test("all slots off leaves the label row empty", () => {
			state.labels = { elapsed: false, remaining: false, total: false, end: false };
			const view = render(<PlayerProgressBar />);

			expect(view.container.querySelectorAll(".sr-only").length).toBe(0);
			expect(view.container.querySelector('[aria-label="Playback position"]')).not.toBeNull();
			view.unmount();
		});
	});
});

describe("player-chapters", () => {
	beforeEach(() => {
		state.duration = 120;
		state.currentTime = 40;
		state.chapters = [...defaultChapters];
	});

	describe("chapters on the progress bar", () => {
		test("chapter ticks and the current chapter label follow the playback order", () => {
			const view = render(<PlayerProgressBar />);
			const ticks = view.container.querySelectorAll("[data-player-chapter-tick]");

			expect(ticks.length).toBe(3);
			// The ticks sit under the range input, so a title would never show; the chapter
			// instead reaches assistive technology through the slider's value text.
			expect([...ticks].every((tick) => tick.getAttribute("title") === null)).toBe(true);
			const slider = view.container.querySelector("input[type='range']");
			expect(slider?.getAttribute("aria-valuetext")).toBe("00:40 of 02:00 · Chapter: Chapter 2");
			expect(view.container.textContent).toContain("Chapter: Chapter 2");
			view.unmount();
		});

		test("hovering a chapter names it in the scrub tooltip caption", () => {
			const view = render(<PlayerProgressBar />);

			hover(view.container, 15);
			expect(view.container.textContent).toContain("Cold open");
			view.unmount();
		});

		test("without chapters there is no chapter UI", () => {
			state.chapters = [];
			const view = render(<PlayerProgressBar />);

			expect(view.container.querySelectorAll("[data-player-chapter-tick]").length).toBe(0);
			expect(view.container.textContent).not.toContain("Chapter:");
			const slider = view.container.querySelector("input[type='range']");
			expect(slider?.getAttribute("aria-valuetext")).not.toContain("Chapter:");
			view.unmount();
		});
	});
});

describe("player-accessibility", () => {
	describe("screen-reader announcements", () => {
		test("a discrete change is spoken in the live region", () => {
			const view = render(<PlayerAnnouncer />);
			const status = view.getByRole("status");
			expect(status.getAttribute("aria-live")).toBe("polite");

			act(() => announcePlayerChange("Quality changed to HD"));
			expect(status.textContent).toBe("Quality changed to HD");
		});

		test("repeated identical updates in the same tick are not re-announced", () => {
			const view = render(<PlayerAnnouncer />);
			const status = view.getByRole("status");

			act(() => announcePlayerChange("Subtitles changed to English"));
			const span = status.firstElementChild;
			act(() => announcePlayerChange("Subtitles changed to English"));

			expect(status.children.length).toBe(1);
			expect(status.firstElementChild).toBe(span);
		});
	});
});
