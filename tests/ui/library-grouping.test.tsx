import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { CatalogGroup, MetadataGroupBy, MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Grouping is a server query modifier; the browser only renders the envelope's groups. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function MockLink({ to, params, children, ...props }: { to: string; params?: { id: string }; children: ReactNode }) {
	return (
		<a href={params?.id ? to.replace("$id", params.id) : to} {...props}>
			{children}
		</a>
	);
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router, Link: MockLink }));

const { cleanup, render } = await import("@testing-library/react");
const { buildLibraryRequestParams } = await import("@/client/hooks/use-library-metadata");
const { libraryGroupSections } = await import("@/utils/library-grouping");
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

describe("library grouping request", () => {
	test("sends quick search and every ordering modifier to the server", () => {
		const filters = {
			q: "matrix",
			groupBy: "decade" as MetadataGroupBy,
			foldersFirst: true,
			unwatchedFirst: true,
		};
		const query = buildLibraryRequestParams("lib-1", "movie", 2, 40, filters);

		expect(query.q).toBe("matrix");
		expect(query.groupBy).toBe("decade");
		expect(query.foldersFirst).toBe(true);
		expect(query.unwatchedFirst).toBe(true);
		expect(query.page).toBe(2);
		expect(query.libraryIds).toBe("lib-1");
	});

	test("omits disabled modifiers", () => {
		const query = buildLibraryRequestParams("lib-1", "tv_show", 1, 40, { groupBy: "none", foldersFirst: false });

		expect(query.groupBy).toBe("none");
		expect(query.foldersFirst).toBe(false);
		expect(query.q).toBeUndefined();
	});
});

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
