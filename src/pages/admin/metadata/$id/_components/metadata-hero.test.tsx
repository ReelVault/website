import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import type { MetadataEditorRow } from "./types";

/**
 * The poster overlay button is icon-only (a pencil over the poster); it must
 * carry an accessible name, not just a hover `title`.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

const { cleanup, render } = await import("@testing-library/react");
const { MetadataHero } = await import("./metadata-hero");

afterEach(() => cleanup());

const metadata = {
	id: "metadata-1",
	title: "A title",
	type: "movie",
	status: null,
	rating: null,
	releaseDate: null,
	originalTitle: null,
	tagline: null,
	originCountry: null,
	configuration: {
		stableKey: "metadata-1",
		primaryProviderId: null,
		sortTitle: null,
		numberingMode: null,
		budget: null,
		revenue: null,
		popularity: 0,
		matchScore: null,
		hasMissingTranslation: false,
	},
	externalIds: [],
	images: [],
} as unknown as MetadataEditorRow;

describe("metadata hero poster button", () => {
	test("the poster overlay exposes its name", () => {
		const view = render(
			<MetadataHero
				metadata={metadata}
				onOpenArtworkPage={() => undefined}
				onOpenIdentifyPage={() => undefined}
				onOpenMergePage={() => undefined}
				onOpenSplitPage={() => undefined}
				onRefresh={() => undefined}
				onRefreshImages={() => undefined}
				onSave={() => undefined}
				onDelete={() => Promise.resolve(undefined)}
				isRefreshing={false}
				isSaving={false}
				isDeleting={false}
			/>,
		);

		expect(view.getByRole("button", { name: "Change poster" })).toBeTruthy();
	});
});
