import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { EpisodeDetailsItem } from "@/client/utils/fields";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The episode body is a real player link with the episode's accessible name;
 * the play action and thumbnail controls stay outside it. Menu content is
 * stubbed because Base UI popup positioning needs layout this DOM lacks;
 * the trigger's popup-open marker still proves the menu opened.
 */

overwriteGetLocale(() => "en");
// React reads browser event support on load, so the DOM must exist before it is imported.
ensureDom();

let spoilerFree = false;
const STUB_MENU_LABEL = "Stub menu item";
const noop = (): void => {
	// Intentionally empty.
};

await mockRouter();
await mock.module("@/client/hooks/use-spoiler-free", () => ({ useSpoilerFree: () => spoilerFree }));
await mock.module("@/components/lazy-render", () => ({
	LazyRender: ({ children }: { children: () => React.ReactNode }) => children(),
}));

const { ContextMenuContent, ContextMenuItem } = await import("@/components/ui/context-menu");

function StubContextMenu() {
	return (
		<ContextMenuContent>
			<ContextMenuItem>{STUB_MENU_LABEL}</ContextMenuItem>
		</ContextMenuContent>
	);
}

await mock.module("@/pages/web/details/components/details-episode-context-menu", () => ({
	DetailsEpisodeContextMenu: StubContextMenu,
}));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { m } = await import("@/paraglide/messages");
const { DetailsEpisodeCard } = await import("@/pages/web/details/components/details-episode-card");

afterEach(() => {
	spoilerFree = false;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const SUMMARY = "The butler did it";
const EPISODE_TITLE = "1. Pilot";
const REVEAL_NAME = /show anyway/i;

function episodeFile(id: string) {
	return {
		id,
		isDefault: true,
		duration: 600,
		fileName: `${id}.mkv`,
		edition: null,
		qualityTag: null,
		source: null,
		formatName: null,
	};
}

function episode(withFile = true): EpisodeDetailsItem {
	const rows = [
		{
			id: "episode-1",
			seasonId: "season-1",
			imageId: null,
			title: "Pilot",
			overview: SUMMARY,
			episodeType: "regular",
			episodeNumber: 1,
			absoluteNumber: null,
			airDate: null,
			mediaFiles: withFile ? [episodeFile("file-1")] : [],
		},
	] as EpisodeDetailsItem[];

	return rows[0] as EpisodeDetailsItem;
}

function renderCard(withFile = true) {
	return render(
		<DetailsEpisodeCard
			episode={episode(withFile)}
			isEpisodeMarking={false}
			isEpisodeUnmarking={false}
			isEpisodeResetting={false}
			onToggleWatched={noop}
			onResetProgress={noop}
			onSelectForFiles={noop}
		/>,
	);
}

function cardLink(view: ReturnType<typeof renderCard>) {
	const links = view.getAllByRole("link", { name: m.web_play_episodetitle({ episodeTitle: EPISODE_TITLE }) });
	const link = links.find((candidate) => candidate.hasAttribute("data-spatial"));
	if (!link) throw new Error("card link missing");

	return link;
}

describe("details episode card link", () => {
	test("the episode body is a real player link and its controls are siblings outside it", () => {
		const view = renderCard();
		const link = cardLink(view);

		expect(link.tagName).toBe("A");
		expect(link.getAttribute("href")).toBe("/player/file-1");
		expect(link.getAttribute("data-spatial")).toBe("true");
		expect(link.getAttribute("aria-hidden")).toBeNull();
		expect(link.tabIndex).toBe(0);
		expect(link.textContent).toContain("Pilot");

		const playLinks = view.getAllByRole("link", { name: m.web_play_episodetitle({ episodeTitle: "Pilot" }) });
		const playActionLink = playLinks.find((candidate) => !candidate.hasAttribute("data-spatial"));
		expect(playActionLink).toBeTruthy();
		expect(link.contains(playActionLink as HTMLElement)).toBe(false);

		const toggleButton = view.getByRole("button", { name: m.components_mark_watched_named({ title: EPISODE_TITLE }) });
		expect(link.contains(toggleButton)).toBe(false);
	});

	test("Enter and Space activate the episode link", () => {
		const view = renderCard();
		const link = cardLink(view);

		let clicks = 0;
		link.addEventListener("click", () => {
			clicks += 1;
		});

		expect(fireEvent.keyDown(link, { key: "Enter" })).toBe(false);
		expect(clicks).toBe(1);
		expect(fireEvent.keyDown(link, { key: " " })).toBe(false);
		expect(clicks).toBe(2);
	});

	test("the context menu opens from the episode link", async () => {
		const view = renderCard();
		const link = cardLink(view);

		fireEvent.contextMenu(link);

		await waitFor(() => expect(link.hasAttribute("data-popup-open")).toBe(true));
	});

	test("revealing a spoiler inside the episode link does not activate the link", () => {
		spoilerFree = true;
		const view = renderCard();

		// fireEvent reports false when the click was canceled, which is what stops the surrounding anchor from activating.
		expect(fireEvent.click(view.getByRole("button", { name: REVEAL_NAME }))).toBe(false);
		expect(view.container.textContent).toContain(SUMMARY);
	});

	test("an episode without a file renders no card link", () => {
		const view = renderCard(false);

		expect(view.container.querySelector("[data-spatial]")).toBeNull();
		expect(view.container.textContent).toContain("Pilot");
	});
});
