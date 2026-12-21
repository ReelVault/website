import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { CatalogGroup } from "@reelvault/sdk";

import type { MetadataCardMetadata } from "@/client/utils/fields";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** Grouping is a server query modifier; the browser only renders the envelope's groups. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

/** Every observed sentinel starts in view, like a list already scrolled to its end. */
class StubIntersectionObserver {
	readonly callback: (entries: Array<{ isIntersecting: boolean; target: Element }>) => void;

	constructor(callback: (entries: Array<{ isIntersecting: boolean; target: Element }>) => void) {
		this.callback = callback;
	}

	observe(target: Element): void {
		this.callback([{ isIntersecting: true, target }]);
	}

	unobserve(): void {
		// Stub: the sentinel stays observed for the whole render.
	}

	disconnect(): void {
		// Stub: see unobserve.
	}
}

Object.defineProperty(globalThis, "IntersectionObserver", { value: StubIntersectionObserver, configurable: true });

await mockRouter();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { LibraryContentGrid } = await import("@/pages/web/_libraries/components/library-content-grid");

type CardMetadata = MetadataCardMetadata;

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	Reflect.deleteProperty(globalThis, "IntersectionObserver");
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

	test("a flat list loads the next page when its sentinel enters the view", () => {
		const onLoadMore = mock(() => undefined);

		render(<LibraryContentGrid validMetadata={[card("a")]} view="list" hasNextPage onLoadMore={onLoadMore} />);

		expect(onLoadMore).toHaveBeenCalledTimes(1);
	});

	test("a grouped list loads the next page when its sentinel enters the view", () => {
		const onLoadMore = mock(() => undefined);

		render(
			<LibraryContentGrid
				validMetadata={[card("a"), card("b"), card("c")]}
				view="list"
				groups={GROUPS}
				hasNextPage
				onLoadMore={onLoadMore}
			/>,
		);

		expect(onLoadMore).toHaveBeenCalledTimes(1);
	});

	test("a list does not retry the next page on its own after a page error", () => {
		const onLoadMore = mock(() => undefined);

		render(<LibraryContentGrid validMetadata={[card("a")]} view="list" hasNextPage hasError onLoadMore={onLoadMore} />);

		expect(onLoadMore).not.toHaveBeenCalled();
	});

	test("an unfiltered empty library says it is empty instead of no search results", () => {
		const view = render(<LibraryContentGrid validMetadata={[]} view="list" />);

		expect(view.getByText("This library is empty")).toBeTruthy();
		expect(view.queryByText("No results")).toBeNull();
	});

	test("a filtered empty result offers a clear-filters action", () => {
		const onResetFilters = mock(() => undefined);
		const view = render(<LibraryContentGrid validMetadata={[]} view="list" hasActiveFilters onResetFilters={onResetFilters} />);

		expect(view.getByText("No results")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Clear all" }));
		expect(onResetFilters).toHaveBeenCalledTimes(1);
	});

	test("an administrator gets a link to manage libraries when the library is empty", () => {
		const view = render(<LibraryContentGrid validMetadata={[]} view="list" canManageLibraries />);

		expect(view.getByRole("link", { name: "Libraries" }).getAttribute("href")).toBe("/admin/libraries");
	});

	test("a regular viewer gets no library-management link when the library is empty", () => {
		const view = render(<LibraryContentGrid validMetadata={[]} view="list" />);

		expect(view.queryByRole("link", { name: "Libraries" })).toBeNull();
	});
});
