import { afterEach, describe, expect, mock, test } from "bun:test";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import type { PreviewMode } from "@/pages/player/utils/player-preview";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom } from "./register-dom";

/** Preview modes change how often the sprite under the pointer is replaced. */
ensureDom();
overwriteGetLocale(() => "en");

const state = {
	mode: "filmstrip" as PreviewMode,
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
	usePlayerInfo: () => ({ duration: 100, mediaFileId: "file-1", metadataId: "meta-1", chapters: [] }),
	usePlayerTime: () => ({ currentTime: 10, finishTime: "12:00" }),
	usePlayerActions: () => ({ seek: mock(() => Promise.resolve()), videoRef: { current: state.video } }),
	usePlayerMarkers: () => ({ markers: [], activeMarker: null, skipActiveMarker: mock() }),
	usePlayerProgressRanges: () => ({ bufferedRanges: [], transcodedRanges: [], transcodeProgressPercent: null }),
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useSeekStep: () => 15,
	usePreviewMode: () => state.mode,
	useChapterThumbnailInterval: () => 10,
	useTimeLabels: () => ({ elapsed: true, remaining: false, total: true, end: true }),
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

await mock.module("@/pages/player/hooks/use-display-refresh-rate", () => ({ useDisplayRefreshRate: () => undefined }));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PlayerProgressBar } = await import("@/pages/player/components/player-progress-bar");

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
	state.prefetch.mockClear();
	state.video.pause.mockClear();
	state.video.play.mockClear();
	state.video.paused = false;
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
