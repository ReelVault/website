import { describe, expect, test } from "bun:test";
import type { CatalogGroup, MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import type { metadataCardFields } from "@/client/utils/fields";
import { libraryGroupSections } from "@/utils/library-grouping";

type CardMetadata = RequireFields<MetadataWithRelation, typeof metadataCardFields>;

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
	test("segments loaded rows by server counts without regrouping them", () => {
		const sections = libraryGroupSections(GROUPS, [card("a"), card("b"), card("c")]);

		expect(sections.map((section) => [section.key, section.count, section.items.length])).toEqual([
			["2020", 2, 2],
			["2010", 1, 1],
		]);
	});

	test("a group cut by the current page keeps its whole-result count", () => {
		const sections = libraryGroupSections(GROUPS, [card("a")]);

		expect(sections).toHaveLength(1);
		expect(sections[0]?.key).toBe("2020");
		expect(sections[0]?.count).toBe(2);
		expect(sections[0]?.items).toHaveLength(1);
	});
});
