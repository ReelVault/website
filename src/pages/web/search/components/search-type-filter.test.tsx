import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { cleanup, fireEvent, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { SearchTypeFilter } = await import("@/pages/web/search/components/search-type-filter");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("search type filter", () => {
	test("selecting one kind emits a single type; selecting two emits comma-separated types", () => {
		const changes: Array<string | undefined> = [];
		const view = render(<SearchTypeFilter types={undefined} onChange={(types) => changes.push(types)} />);

		fireEvent.click(view.getByRole("button", { name: "Movies" }));
		expect(changes).toEqual(["movie"]);

		view.rerender(<SearchTypeFilter types="movie" onChange={(types) => changes.push(types)} />);
		fireEvent.click(view.getByRole("button", { name: "Shows" }));
		expect(changes).toEqual(["movie", "movie,tv_show"]);
	});

	test("All clears an active type selection", () => {
		const changes: Array<string | undefined> = [];
		const view = render(<SearchTypeFilter types="person" onChange={(types) => changes.push(types)} />);

		fireEvent.click(view.getByRole("button", { name: "All" }));

		expect(changes).toEqual([undefined]);
	});
});
