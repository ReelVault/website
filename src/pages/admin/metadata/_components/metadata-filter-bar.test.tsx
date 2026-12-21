import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import { MetadataFilterBar } from "./metadata-filter-bar";

/** The media chips are one labelled group, like the type and sort selects beside them. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");

afterEach(() => cleanup());
afterAll(() => {
	unregisterDom();
});

describe("metadata filter bar", () => {
	test("the media filter group is named", () => {
		const view = render(
			<MetadataFilterBar
				searchQuery=""
				onSearchChange={() => undefined}
				mediaFilter="all"
				onFilterChange={() => undefined}
				typeFilter={undefined}
				onTypeChange={() => undefined}
				sort="recent"
				onSortChange={() => undefined}
			/>,
		);

		expect(view.getByRole("group", { name: "Filter by media" })).toBeTruthy();
	});
});
