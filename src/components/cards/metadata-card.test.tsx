import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactElement, ReactNode } from "react";

import type { MetadataCardMetadata } from "@/client/utils/fields";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The card body is the details link itself: a real anchor with the accessible
 * name, spatial-navigation marker and native href. Play, options and genre
 * controls are siblings layered over the poster, never inside that anchor.
 * Menu content is stubbed because Base UI popup positioning needs layout
 * this DOM lacks; the trigger's popup-open marker still proves it opened.
 */

overwriteGetLocale(() => "en");
// React reads browser event support on load, so the DOM must exist before it is imported.
ensureDom();

const TITLE = "First title";
const STUB_MENU_LABEL = "Stub menu item";
const noop = (): void => {
	// Intentionally empty.
};

await mockRouter();
await mock.module("@/client/hooks/use-profile-preferences", () => ({ useHideRatingOverlay: () => false }));
await mock.module("@/client/hooks/use-watch-status", () => ({
	useWatchStatus: () => ({ status: "unwatched", progressPercent: null }),
}));
await mock.module("@/components/cards/use-metadata-card-actions", () => ({
	copyTitleId: noop,
	copyTitleLink: noop,
	useMetadataCardActions: () => ({
		identifyOpen: false,
		setIdentifyOpen: noop,
		isInteracted: true,
		handleInteract: noop,
		canEdit: false,
		canRefresh: false,
		suggestion: { mediaFileId: "file-1" },
		isSuggestionLoading: false,
		isOnWatchlist: false,
		isWatchlistPending: false,
		isMarkingWatched: false,
		isWatched: false,
		handleMarkWatched: noop,
		handleMarkUnwatched: noop,
		handleAddToWatchlist: noop,
		handleCopyLink: noop,
		handleCopyId: noop,
		handleOpenFileDetails: noop,
		handleOpenIdentify: noop,
		handleWarmIdentify: noop,
		handleWarmRefresh: noop,
		handleRefreshMetadata: noop,
		handleRefreshImages: noop,
	}),
}));

const { ContextMenuContent, ContextMenuItem } = await import("@/components/ui/context-menu");

function StubContextMenu() {
	return (
		<ContextMenuContent>
			<ContextMenuItem>{STUB_MENU_LABEL}</ContextMenuItem>
		</ContextMenuContent>
	);
}

await mock.module("@/components/cards/metadata-card-context-menu", () => ({ MetadataCardContextMenu: StubContextMenu }));
await mock.module("@/components/cards/metadata-card-dialogs", () => ({ MetadataCardDialogs: () => null }));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
/** The card's standalone host reads the query client, so every render needs the provider. */
function renderCard(element: ReactElement) {
	return render(element, {
		wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
	});
}
const { m } = await import("@/paraglide/messages");
const { MetadataCard } = await import("@/components/cards/metadata-card");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

type CardMetadata = MetadataCardMetadata;

function card(id: string): CardMetadata {
	const rows = [
		{
			id,
			type: "movie",
			title: TITLE,
			releaseDate: "2020-01-01",
			rating: { avgScore: 0, scores: [] },
			genres: [{ id: "genre-1", name: "Drama" }],
			images: [],
		},
	] as CardMetadata[];

	return rows[0] as CardMetadata;
}

describe("metadata card link", () => {
	test("the card body is a real details link and its controls are siblings outside it", () => {
		const view = renderCard(<MetadataCard metadata={card("meta-1")} />);

		const cardLink = view.getByRole("link", { name: m.components_metadata_card_view_details_title({ title: TITLE }) });
		expect(cardLink.tagName).toBe("A");
		expect(cardLink.getAttribute("href")).toBe("/details/meta-1");
		expect(cardLink.getAttribute("data-spatial")).toBe("true");
		expect(cardLink.getAttribute("aria-hidden")).toBeNull();
		expect(cardLink.tabIndex).toBe(0);
		expect(cardLink.className).toContain("-webkit-touch-callout:none");
		expect(cardLink.querySelector("a, button")).toBeNull();

		const playLink = view.getByRole("link", { name: m.components_metadata_card_play_title({ title: TITLE }) });
		expect(playLink.getAttribute("href")).toBe("/player/file-1");
		expect(cardLink.contains(playLink)).toBe(false);

		const genreLink = view.getByRole("link", { name: "Drama" });
		expect(genreLink.getAttribute("href")).toBe("/genres/genre-1");
		expect(cardLink.contains(genreLink)).toBe(false);

		const optionsButton = view.getByRole("button", { name: m.components_options_for({ title: TITLE }) });
		expect(cardLink.contains(optionsButton)).toBe(false);
	});

	test("an accessible label override names the card link", () => {
		const view = renderCard(<MetadataCard metadata={card("meta-1")} accessibleLabel="Rank 1: First title, 12 plays" />);

		expect(view.getByRole("link", { name: "Rank 1: First title, 12 plays" }).getAttribute("href")).toBe("/details/meta-1");
	});

	test("Enter and Space activate the card link", () => {
		const view = renderCard(<MetadataCard metadata={card("meta-1")} />);
		const cardLink = view.getByRole("link", { name: m.components_metadata_card_view_details_title({ title: TITLE }) });

		let clicks = 0;
		cardLink.addEventListener("click", () => {
			clicks += 1;
		});

		expect(fireEvent.keyDown(cardLink, { key: "Enter" })).toBe(false);
		expect(clicks).toBe(1);
		expect(fireEvent.keyDown(cardLink, { key: " " })).toBe(false);
		expect(clicks).toBe(2);
	});

	test("the context menu opens from the card link", async () => {
		const view = renderCard(<MetadataCard metadata={card("meta-1")} />);
		const cardLink = view.getByRole("link", { name: m.components_metadata_card_view_details_title({ title: TITLE }) });

		fireEvent.contextMenu(cardLink);

		await waitFor(() => expect(cardLink.hasAttribute("data-popup-open")).toBe(true));
	});
});
