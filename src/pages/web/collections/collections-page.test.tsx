import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let variant: "cached-error" | "cold-error" = "cached-error";
const collection = { id: "collection-1", name: "Favorites" };
const page = { data: [collection], page: 1, totalPages: 2, total: 13 };

await mock.module("@/pages/web/collections/use-collections-page", () => ({
	useCollectionsPage: () => ({
		collections: variant === "cold-error" ? undefined : page,
		isLoading: false,
		isError: true,
		refetch: () => Promise.resolve(),
		filters: { q: "", sort: "name-asc", minItems: undefined, hasFilters: false },
		actions: {
			setQuery: () => undefined,
			setSort: () => undefined,
			setMinItems: () => undefined,
			clearFilters: () => undefined,
			setPage: () => undefined,
		},
	}),
}));

function CollectionsToolbarStub() {
	return null;
}
function CollectionListCardStub({ collection: item }: { collection: { name: string } }) {
	return <div>{item.name}</div>;
}
function LazyRenderStub({ children }: { children: () => ReactNode }) {
	return <>{children()}</>;
}

await mock.module("@/pages/web/collections/components/collections-toolbar", () => ({
	CollectionsToolbar: CollectionsToolbarStub,
}));
await mock.module("@/pages/web/collections/components/collection-list-card", () => ({
	CollectionListCard: CollectionListCardStub,
}));
await mock.module("@/components/lazy-render", () => ({
	LazyRender: LazyRenderStub,
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: CollectionsPage } = await import("@/pages/web/collections/collections-page");

afterEach(() => {
	cleanup();
	variant = "cached-error";
});
afterAll(() => mock.restore());
registerDomSuite();

describe("collections page", () => {
	test("a failed refetch keeps the cached grid and pagination", () => {
		const view = render(<CollectionsPage />);

		expect(view.getByText("Favorites")).toBeTruthy();
		expect(view.queryByText("Could not load collections.")).toBeNull();
		expect(view.container.querySelector("nav")).not.toBeNull();
	});

	test("a cold failure without cached data shows the error state", () => {
		variant = "cold-error";
		const view = render(<CollectionsPage />);

		expect(view.getByText("Could not load collections.")).toBeTruthy();
		expect(view.queryByText("Favorites")).toBeNull();
	});
});
