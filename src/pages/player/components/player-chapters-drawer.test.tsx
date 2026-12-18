import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Chapter thumbnails come from the shared trickplay sprite and obey the interval/cap. */
ensureDom();
overwriteGetLocale(() => "en");

const JUMP_CHAPTER_NAME = /Jump to chapter/;

const state = {
	interval: 10 as 0 | 5 | 10 | 30,
	chapters: [
		{ id: "c1", title: "One", startSeconds: 0, endSeconds: 90, index: 0 },
		{ id: "c2", title: "Two", startSeconds: 90, endSeconds: 180, index: 1 },
	] as MediaFileChapter[],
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
	usePlayerInfo: () => ({ duration: 180, mediaFileId: "file-1", metadataId: "meta-1", profileId: "profile-1", chapters: state.chapters }),
	usePlayerTime: () => ({ currentTime: 20, finishTime: "12:00" }),
	usePlayerActions: () => ({ seek: mock(() => Promise.resolve()) }),
}));

await mock.module("@/pages/player/hooks/use-player-local-preferences", () => ({
	useChapterThumbnailInterval: () => state.interval,
}));

await mock.module("@/pages/player/hooks/use-player-trickplay", () => ({
	usePlayerTrickplay: () => ({
		getThumbnailAt: () => ({ found: true, url: "/artifacts/sprite.jpg", x: 0, y: 0, width: 40, height: 22 }),
		markSpriteUnavailable: mock(),
	}),
}));

const { act, cleanup, fireEvent, render, within } = await import("@testing-library/react");
const { PlayerChaptersDrawer } = await import("@/pages/player/components/player-chapters-drawer");

afterEach(() => {
	cleanup();
	state.interval = 10;
});

afterAll(async () => {
	await act(async () => {
		// Flush pending scheduler work before the DOM globals are removed.
	});
	cleanup();
	unregisterDom();
});

async function openChapters() {
	const view = render(<PlayerChaptersDrawer />);
	fireEvent.click(within(view.container).getByRole("button", { name: "Chapters" }));
	await within(document.body).findAllByRole("button", { name: JUMP_CHAPTER_NAME });

	return view;
}

describe("chapter list opening", () => {
	test("chapter names carry the title and time range, and the list scrolls to the active chapter", async () => {
		const scrolledTo: string[] = [];
		const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView")?.value as
			| typeof Element.prototype.scrollIntoView
			| undefined;
		Element.prototype.scrollIntoView = function (this: Element) {
			scrolledTo.push(this.getAttribute("aria-label") ?? "");
		};
		try {
			const view = await openChapters();

			const buttons = await within(document.body).findAllByRole("button", { name: JUMP_CHAPTER_NAME });
			expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
				"Jump to chapter 1: One, 00:00 – 01:30",
				"Jump to chapter 2: Two, 01:30 – 03:00",
			]);
			// currentTime 20 puts chapter 1 active: exactly that row is scrolled into view, once.
			expect(scrolledTo.filter((label) => label.startsWith("Jump to chapter"))).toEqual(["Jump to chapter 1: One, 00:00 – 01:30"]);
			expect(document.querySelector('[data-slot="drawer-popup"]')?.className).toContain("env(safe-area-inset-left)");
			view.unmount();
		} finally {
			if (originalScrollIntoView) Element.prototype.scrollIntoView = originalScrollIntoView;
		}
	});

	test("scrolls instantly when the user prefers reduced motion", async () => {
		const originalMatchMedia = window.matchMedia;
		const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView")?.value as
			| typeof Element.prototype.scrollIntoView
			| undefined;
		const behaviors: Array<ScrollBehavior | undefined> = [];
		window.matchMedia = (query: string) => {
			const list = originalMatchMedia.call(window, query);
			Object.defineProperty(list, "matches", {
				configurable: true,
				value: query === "(prefers-reduced-motion: reduce)",
			});

			return list;
		};
		Element.prototype.scrollIntoView = (arg?: boolean | ScrollIntoViewOptions) => {
			if (typeof arg === "object") behaviors.push(arg.behavior);
		};
		try {
			const view = await openChapters();

			expect(behaviors).toContain("auto");
			expect(behaviors).not.toContain("smooth");
			view.unmount();
		} finally {
			window.matchMedia = originalMatchMedia;
			if (originalScrollIntoView) Element.prototype.scrollIntoView = originalScrollIntoView;
		}
	});
});

describe("chapter thumbnail sprites", () => {
	test("the ten-second default samples both chapters from the shared sprite", async () => {
		const view = await openChapters();
		const thumbnails = document.querySelectorAll("[data-player-chapter-thumb]");

		expect(thumbnails.length).toBeGreaterThan(0);
		expect(
			[...thumbnails].every((thumb) =>
				decodeURIComponent((thumb.firstElementChild as HTMLElement).style.backgroundImage).includes("/artifacts/sprite.jpg"),
			),
		).toBe(true);
		view.unmount();
	});

	test("off renders no thumbnails at all", async () => {
		state.interval = 0;
		const view = await openChapters();

		expect(document.querySelectorAll("[data-player-chapter-thumb]").length).toBe(0);
		view.unmount();
	});
});
