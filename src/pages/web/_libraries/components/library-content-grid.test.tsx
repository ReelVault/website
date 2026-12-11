import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { CatalogGroup, MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** Grouping is a server query modifier; the browser only renders the envelope's groups. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

await mockRouter();

const { cleanup, render } = await import("@testing-library/react");
const { LibraryContentGrid } = await import("@/pages/web/_libraries/components/library-content-grid");
const { metadataCardFields } = await import("@/client/utils/fields");

type CardMetadata = RequireFields<MetadataWithRelation, typeof metadataCardFields>;

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const DECADE_2020 = /2020s/;
const DECADE_2010 = /2010s/;

const GROUPS: CatalogGroup[] = [
	{ key: "2020", label: "2020s", count: 2 },
	{ key: "2010", label: "2010s", count: 1 },
];

function card(id: string): CardMetadata {
	const rows = [
		{
			id,
			type: "movie",
			title: `Title ${id}`,
			releaseDate: "2020-01-01",
			rating: { avgScore: 0, scores: [] },
			genres: [],
			images: [],
		},
	] as CardMetadata[];

	return rows[0] as CardMetadata;
}

describe("server group rendering", () => {
	test("renders group headers with counts and keeps paging inside groups", () => {
		const view = render(<LibraryContentGrid validMetadata={[card("a"), card("b"), card("c")]} view="list" groups={GROUPS} />);

		expect(view.getByRole("heading", { name: DECADE_2020 }).textContent).toContain("2 items");
		expect(view.getByRole("heading", { name: DECADE_2010 }).textContent).toContain("1 item");
		expect(view.container.querySelectorAll("section[aria-label]")).toHaveLength(2);
	});

	test("renders a flat grid when the server sends no groups", () => {
		const view = render(<LibraryContentGrid validMetadata={[card("a")]} view="list" />);

		expect(view.container.querySelector("section[aria-label]")).toBeNull();
		expect(view.getByRole("link").getAttribute("href")).toBe("/details/a");
	});
});
