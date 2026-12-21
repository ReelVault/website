import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { Collection, RequireFields } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The collection shelf shows its loading skeleton and retry state instead of vanishing. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());
overwriteGetLocale(() => "en");

interface Row {
	id: string;
}
interface Page {
	data: Row[];
}
let page: Page | undefined;
let pending = false;
let failed = false;
let refetches = 0;
const collectionRefetch = () => {
	refetches += 1;

	return undefined;
};

function TestLink({ children }: { children?: ReactNode }) {
	return <a href="/">{children}</a>;
}
function TestCarousel({ items }: { items: Array<{ key: string; children: ReactNode }> }) {
	return (
		<div>
			{items.map((item) => (
				<div key={item.key}>{item.children}</div>
			))}
		</div>
	);
}
function TestCollectionCard({ metadata }: { metadata: Row }) {
	return <span>{`card-${metadata.id}`}</span>;
}

await mock.module("@tanstack/react-router", () => ({
	Link: TestLink,
	useNavigate: () => () => undefined,
	useParams: () => ({}),
	useSearch: () => ({}),
	useRouter: () => ({}),
	useLocation: () => ({}),
	Outlet: () => null,
}));
await mock.module("@/pages/web/details/components/details-carousel", () => ({ DetailsCarousel: TestCarousel }));
await mock.module("@/components/cards/collection-card", () => ({ CollectionCard: TestCollectionCard }));
await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadataCollection: () => {
		if (pending) return { data: undefined, isPending: true, isError: false, error: null, refetch: collectionRefetch };
		if (failed) return { data: page, isPending: false, isError: true, error: new Error("boom"), refetch: collectionRefetch };

		return { data: page, isPending: false, isError: false, error: null, refetch: collectionRefetch };
	},
}));

const TRY_AGAIN_LINK = /try again/i;
const REFRESH_FAILED_TEXT = /could not refresh/i;

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { DetailsCollections } = await import("@/pages/web/details/sections/details-collections");

const COLLECTIONS = [{ id: "collection-1" }] as unknown as Array<RequireFields<Collection, "id">>;

afterEach(() => {
	cleanup();
	page = undefined;
	pending = false;
	failed = false;
	refetches = 0;
});

describe("details collections", () => {
	test("no collection on the title renders nothing, even while the query is pending", () => {
		pending = true;

		const view = render(<DetailsCollections metadataId="title-1" collections={[]} />);

		expect(view.container.textContent).toBe("");
	});

	test("a pending collection query renders the titled skeleton", () => {
		pending = true;

		const view = render(<DetailsCollections metadataId="title-1" collections={COLLECTIONS} />);

		expect(view.getByText("Series Collection")).toBeTruthy();
		expect(view.getByRole("status")).toBeTruthy();
		expect(view.queryByText("Could not fetch the collection contents.")).toBeNull();
	});

	test("a failed collection query renders the error state with retry", () => {
		failed = true;

		const view = render(<DetailsCollections metadataId="title-1" collections={COLLECTIONS} />);

		expect(view.getByText("Series Collection")).toBeTruthy();
		expect(view.getByText("Could not fetch the collection contents.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: TRY_AGAIN_LINK }));
		expect(refetches).toBe(1);
	});

	test("a failed refetch keeps the cards under a refresh note with retry", () => {
		page = { data: [{ id: "title-1" }, { id: "title-2" }] };
		failed = true;

		const view = render(<DetailsCollections metadataId="title-1" collections={COLLECTIONS} />);

		expect(view.getByText("card-title-1")).toBeTruthy();
		expect(view.getByText("card-title-2")).toBeTruthy();
		expect(view.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
		expect(view.queryByText("Could not fetch the collection contents.")).toBeNull();
		expect(view.queryByRole("alert")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: TRY_AGAIN_LINK }));
		expect(refetches).toBe(1);
	});

	test("a collection with one title renders nothing", () => {
		page = { data: [{ id: "title-1" }] };

		const view = render(<DetailsCollections metadataId="title-1" collections={COLLECTIONS} />);

		expect(view.container.textContent).toBe("");
	});

	test("a collection with several titles renders their cards", () => {
		page = { data: [{ id: "title-1" }, { id: "title-2" }] };

		const view = render(<DetailsCollections metadataId="title-1" collections={COLLECTIONS} />);

		expect(view.getByText("Series Collection")).toBeTruthy();
		expect(view.getByText("card-title-1")).toBeTruthy();
		expect(view.getByText("card-title-2")).toBeTruthy();
		expect(view.getByText("Go to collection")).toBeTruthy();
	});
});
