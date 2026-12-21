import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import { LibraryFilterBar } from "./library-filter-bar";

/** The content-type chips are one labelled group, like the sort select beside them. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");

afterEach(() => cleanup());
afterAll(() => {
	unregisterDom();
});

describe("library filter bar", () => {
	test("the type filter group is named by its content-type label", () => {
		const view = render(
			<LibraryFilterBar
				typeFilter="all"
				onTypeFilterChange={() => undefined}
				search=""
				onSearchChange={() => undefined}
				sort="name"
				onSortChange={() => undefined}
				totalCount={3}
				movieCount={1}
				tvCount={1}
				localCount={1}
			/>,
		);

		expect(view.getByRole("group", { name: "Content type" })).toBeTruthy();
	});
});
