import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { SearchResult } from "@reelvault/sdk";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Server search results are already card-ready. Each type must land on its own
 * real anchor, and the card must show the image/title/subtitle/year it received.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

interface MockLinkProps {
	to: string;
	params?: { id: string };
	children: ReactNode;
}

function MockLink({ to, params, children, ...props }: MockLinkProps) {
	return (
		<a href={params?.id ? to.replace("$id", params.id) : to} {...props}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({
	Link: MockLink,
}));

const {
	CollectionSearchCard,
	CompanySearchCard,
	EpisodeSearchCard,
	GenreSearchCard,
	KeywordSearchCard,
	PersonSearchCard,
	SearchResultCard,
	TitleSearchCard,
} = await import("@/pages/web/search/components/search-result-cards");

afterAll(() => {
	mock.restore();
	unregisterDom();
});
afterEach(() => cleanup());

const ITEM: SearchResult = {
	id: "item-1",
	title: "Example",
	type: "movie",
	imagePath: "/v1/images/poster-1",
	subtitle: "A subtitle",
	year: 2024,
};

const href = (item: SearchResult) =>
	render(<SearchResultCard item={item} />)
		.container.querySelector("a")
		?.getAttribute("href");

describe("search result cards", () => {
	test("titles link to the details page and render the server's card data", () => {
		const view = render(<TitleSearchCard item={ITEM} />);

		expect(view.getByRole("link").getAttribute("href")).toBe("/details/item-1");
		expect(view.container.querySelector("img")?.getAttribute("src")).toContain("/v1/images/poster-1");
		expect(view.getByText("Example")).toBeTruthy();
		expect(view.getByText("A subtitle · 2024")).toBeTruthy();
	});

	test("people, collections, genres, keywords and companies link to their pages", () => {
		expect(
			render(<PersonSearchCard item={ITEM} />)
				.container.querySelector("a")
				?.getAttribute("href"),
		).toBe("/person/item-1");
		expect(
			render(<CollectionSearchCard item={ITEM} />)
				.container.querySelector("a")
				?.getAttribute("href"),
		).toBe("/collections/item-1");
		expect(
			render(<GenreSearchCard item={ITEM} />)
				.container.querySelector("a")
				?.getAttribute("href"),
		).toBe("/genres/item-1");
		expect(
			render(<KeywordSearchCard item={ITEM} />)
				.container.querySelector("a")
				?.getAttribute("href"),
		).toBe("/keywords/item-1");
		expect(
			render(<CompanySearchCard item={ITEM} />)
				.container.querySelector("a")
				?.getAttribute("href"),
		).toBe("/companies/item-1");
	});

	test("episodes render as a card without a broken standalone link", () => {
		const view = render(<EpisodeSearchCard item={{ ...ITEM, type: "episode" }} />);

		expect(view.queryByRole("link")).toBeNull();
		expect(view.getByText("Example")).toBeTruthy();
	});

	test("the dispatcher picks the card by the server type", () => {
		expect(href(ITEM)).toBe("/details/item-1");
		expect(href({ ...ITEM, type: "tv_show" })).toBe("/details/item-1");
		expect(href({ ...ITEM, type: "person" })).toBe("/person/item-1");
		expect(href({ ...ITEM, type: "company" })).toBe("/companies/item-1");
		expect(href({ ...ITEM, type: "episode" })).toBeUndefined();
	});
});
