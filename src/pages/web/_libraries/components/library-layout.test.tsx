import { afterEach, describe, expect, mock, test } from "bun:test";

import type { InfiniteData } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { LibraryMetadataResponse, useLibraryMetadataInfinite } from "@/client/hooks/use-library-metadata";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import type { useLibraryLogic } from "./use-library-logic";

/**
 * The library grid's full error state is only for a read that never produced
 * data. An empty library answered by the server is data: a failed refetch of
 * it (or of a loaded page) keeps the grid instead of reporting a failed fetch.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

type QueryResult = ReturnType<typeof useLibraryMetadataInfinite>;

const emptyPage: InfiniteData<LibraryMetadataResponse> = {
	pages: [{ data: [], total: 0 } as unknown as LibraryMetadataResponse],
	pageParams: [undefined],
};
const loadedPage: InfiniteData<LibraryMetadataResponse> = {
	pages: [{ data: [{ id: "metadata-1" }], total: 1 } as unknown as LibraryMetadataResponse],
	pageParams: [undefined],
};

let queryResult: QueryResult = undefined as unknown as QueryResult;
let refetches = 0;

function failedResult(data: InfiniteData<LibraryMetadataResponse> | undefined): QueryResult {
	return {
		data,
		isPending: false,
		isError: true,
		error: new Error("library contents read failed"),
		refetch: () => {
			refetches += 1;

			return Promise.resolve();
		},
		isFetchingNextPage: false,
		hasNextPage: false,
		fetchNextPage: () => Promise.resolve(),
	} as unknown as QueryResult;
}

await mock.module("@/client/hooks/use-library-metadata", () => ({
	useLibraryMetadataInfinite: () => queryResult,
}));

await mock.module("@/client/hooks/use-current-profile", () => ({
	useCurrentUser: () => ({ profile: { id: "profile-1" } }),
}));

await mock.module("@/client/hooks/use-viewer", () => ({
	useIsAdmin: () => false,
}));

await mock.module("@/client/hooks/use-library-view-preferences", () => ({
	useLibraryViewPreferences: () => ({ view: "grid", cardSize: "normal" }),
}));

function Passthrough({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

await mock.module("@/pages/web/_libraries/components/library-header", () => ({
	LibraryHeader: Passthrough,
}));

await mock.module("@/pages/web/_libraries/components/library-toolbar", () => ({
	LibraryToolbar: () => null,
}));

function LibraryContentGridStub({ validMetadata }: { validMetadata: unknown[] }) {
	return <div>{validMetadata.length === 0 ? "grid empty" : `grid with ${validMetadata.length} items`}</div>;
}

await mock.module("@/pages/web/_libraries/components/library-content-grid", () => ({
	LibraryContentGrid: LibraryContentGridStub,
}));

const { LibraryLayout } = await import("@/pages/web/_libraries/components/library-layout");

const logic = {
	state: {},
	actions: {},
	data: {},
	filters: {},
} as unknown as ReturnType<typeof useLibraryLogic>;

function renderLayout() {
	return render(<LibraryLayout currentLibrary={{ id: "lib-1", type: "movies", name: "Movies" }} allLibraries={[]} logic={logic} />);
}

afterEach(() => {
	cleanup();
	refetches = 0;
});
registerDomSuite(() => mock.restore());

describe("library layout error gate", () => {
	test("a cold failed read shows the full error state with a retry", () => {
		queryResult = failedResult(undefined);
		const view = renderLayout();

		expect(view.getByText("Could not fetch the library contents.")).toBeTruthy();
		expect(view.queryByText("grid empty")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("an empty cached answer keeps the empty grid when a refetch fails", () => {
		queryResult = failedResult(emptyPage);
		const view = renderLayout();

		expect(view.getByText("grid empty")).toBeTruthy();
		expect(view.queryByText("Could not fetch the library contents.")).toBeNull();
	});

	test("a loaded page keeps its grid when a later refetch fails", () => {
		queryResult = failedResult(loadedPage);
		const view = renderLayout();

		expect(view.getByText("grid with 1 items")).toBeTruthy();
		expect(view.queryByText("Could not fetch the library contents.")).toBeNull();
		expect(view.getByText("Could not refresh — showing the last loaded data.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});
});
