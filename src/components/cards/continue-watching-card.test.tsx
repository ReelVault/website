import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ContinueWatchingItem } from "@reelvault/sdk/common";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The card's body opens the title's details page; only the round play button starts playback.
 * Each card state (visible, paused) has one action set, shared by the hover icons and the menu.
 */

beforeAll(() => ensureDom());

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { m } = await import("@/paraglide/messages");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");
await mockRouter();
const { ContinueWatchingCard } = await import("@/components/cards/continue-watching-card");

const TITLE = "First title";
const noop = () => undefined;

function makeItem(dismissedAt?: string): ContinueWatchingItem {
	return {
		mediaFileId: "file-a",
		metadata: { id: "meta-a", title: TITLE, type: "movie" },
		backdropId: null,
		backdropUpdatedAt: null,
		episode: null,
		position: 30,
		duration: 100,
		progressPercent: 30,
		pinned: false,
		...(dismissedAt === undefined ? {} : { dismissedAt }),
	};
}

function renderVisibleCard() {
	return render(<ContinueWatchingCard item={makeItem()} onDismiss={noop} onMarkWatched={noop} onTogglePin={noop} />);
}

function renderPausedCard() {
	return render(
		<ContinueWatchingCard
			item={makeItem("2026-11-28T10:00:00.000Z")}
			onRestore={noop}
			onReset={noop}
			onMarkWatched={noop}
			onTogglePin={noop}
		/>,
	);
}

/** Hover icons; the confirm trigger keeps its alert-dialog slot, so both slots are matched. */
function actionLabels(container: HTMLElement): string[] {
	return [...container.querySelectorAll<HTMLElement>('[data-slot="button"], [data-slot="alert-dialog-trigger"]')].map(
		(el) => el.getAttribute("aria-label") ?? "",
	);
}

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("continue watching card click", () => {
	test("the card opens the title's details and only the play button links to the player", () => {
		const view = renderVisibleCard();

		const cardLink = view.getByRole("link", { name: m.components_metadata_card_view_details_title({ title: TITLE }) });
		expect(cardLink.getAttribute("href")).toBe("/details/meta-a");

		const playLinks = view.getAllByRole("link", { name: m.components_cw_resume_named({ title: TITLE }) });
		expect(playLinks.length).toBeGreaterThan(0);
		for (const link of playLinks) expect(link.getAttribute("href")).toBe("/player/file-a");
	});
});

describe("continue watching card actions", () => {
	test("a visible card offers resume, details, pin, mark watched and remove from Continue Watching, never reset", () => {
		const view = renderVisibleCard();

		expect(actionLabels(view.container)).toEqual([
			m.components_cw_resume_named({ title: TITLE }),
			m.components_cw_show_metadata_named({ title: TITLE }),
			m.components_cw_pin_named({ title: TITLE }),
			m.components_mark_watched_named({ title: TITLE }),
			m.components_cw_dismiss_named({ title: TITLE }),
		]);
	});

	test("a paused card offers the same actions plus restore and remove progress", async () => {
		const view = renderPausedCard();

		await waitFor(() => expect(actionLabels(view.container)).toHaveLength(6), { timeout: 5000 });
		expect(actionLabels(view.container)).toEqual([
			m.components_cw_resume_named({ title: TITLE }),
			m.components_cw_show_metadata_named({ title: TITLE }),
			m.components_cw_pin_named({ title: TITLE }),
			m.components_mark_watched_named({ title: TITLE }),
			m.components_cw_restore_named({ title: TITLE }),
			m.components_cw_remove_progress_named({ title: TITLE }),
		]);
	});
});
