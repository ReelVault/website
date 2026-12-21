import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Both mode switches in the identify flow are labelled groups: apply mode and
 * search mode. A failed provider search is an error with a retry, never the
 * "no matching titles" empty state.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

let searchFailed = false;
let searching = false;
let hasData = false;
let refetchCalls = 0;

await mock.module("@/client/hooks/use-rematch-metadata", () => ({
	useRematchMetadata: () => ({
		searchResults: [],
		hasSearchData: hasData,
		isSearching: searching,
		isSearchError: searchFailed,
		refetchSearch: () => {
			refetchCalls++;

			return Promise.resolve();
		},
		triggerSearch: () => undefined,
		triggerExternalIdSearch: () => undefined,
		rematch: () => undefined,
		isRematching: false,
		linkProvider: () => undefined,
		isLinking: false,
	}),
}));
await mock.module("@/client/hooks/use-providers", () => ({
	useProviderConfigurations: () => ({ data: [] }),
	flattenProviderSearchResults: () => (hasData ? [{ providerId: "tmdb", externalId: "tt-1", title: "Cached Candidate" }] : []),
}));

function StubCandidateCard({ candidate }: { candidate: { externalId: string } }) {
	return <div>{candidate.externalId}</div>;
}

await mock.module("@/components/provider-candidate-card", () => ({
	ProviderCandidateCard: StubCandidateCard,
}));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { IdentifyPanel } = await import("@/components/identify/identify-panel");

afterEach(() => {
	searchFailed = false;
	searching = false;
	hasData = false;
	refetchCalls = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("identify panel mode groups", () => {
	test("the action-mode and search-mode groups are named", () => {
		const view = render(
			<IdentifyPanel metadataId="title-1" mediaType="movie" initialTitle="Anthology" variant="dialog" onApplied={() => undefined} />,
		);

		expect(view.getByRole("group", { name: "Action mode" })).toBeTruthy();
		expect(view.getByRole("group", { name: "Search mode" })).toBeTruthy();
	});

	test("a failed provider search shows an error with a retry, not no-matching-titles", async () => {
		searchFailed = true;
		const view = render(
			<IdentifyPanel metadataId="title-1" mediaType="movie" initialTitle="Anthology" variant="dialog" onApplied={() => undefined} />,
		);

		expect(view.getByText("Provider search error")).toBeTruthy();
		expect(view.getByRole("alert").textContent).toContain("Provider search error");
		expect(
			view.queryByText("No matching titles found. Try different spelling, drop the year, or search by ID at the selected provider."),
		).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("a refetch of the same search keeps the cached candidates instead of the skeleton", () => {
		hasData = true;
		searching = true;
		const view = render(
			<IdentifyPanel metadataId="title-1" mediaType="movie" initialTitle="Anthology" variant="dialog" onApplied={() => undefined} />,
		);

		expect(view.getByText("tt-1")).toBeTruthy();
		expect(view.queryByText("Provider search error")).toBeNull();
	});

	test("a failed refetch with cached candidates keeps them instead of the error state", () => {
		hasData = true;
		searchFailed = true;
		const view = render(
			<IdentifyPanel metadataId="title-1" mediaType="movie" initialTitle="Anthology" variant="dialog" onApplied={() => undefined} />,
		);

		expect(view.getByText("tt-1")).toBeTruthy();
		expect(view.queryByText("Provider search error")).toBeNull();
	});
});
