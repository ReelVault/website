import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Both mode switches in the identify flow are labelled groups: apply mode and search mode. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

await mock.module("@/client/hooks/use-rematch-metadata", () => ({
	useRematchMetadata: () => ({
		searchResults: [],
		isSearching: false,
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
	flattenProviderSearchResults: () => [],
}));

const { cleanup, render } = await import("@testing-library/react");
const { IdentifyPanel } = await import("@/components/identify/identify-panel");

afterEach(() => cleanup());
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
});
