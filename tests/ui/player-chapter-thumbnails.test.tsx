import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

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

describe("chapter thumbnail sprites", () => {
	test("the ten-second default samples both chapters from the shared sprite", async () => {
		const view = await openChapters();
		const thumbnails = document.querySelectorAll("[data-player-chapter-thumb]");

		expect(thumbnails.length).toBe(18);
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

	test("a wider interval lowers the number of sprite requests", async () => {
		state.interval = 30;
		const view = await openChapters();

		expect(document.querySelectorAll("[data-player-chapter-thumb]").length).toBe(6);
		view.unmount();
	});
});
