import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A resync refetch of the library lists must not unmount the library view
 * (and the filter logic living in it) when the library itself is known from
 * the cache — only an unknown library is the error/empty screen.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

let libraryError: Error | null = null;
let knownLibrary: { id: string; name: string; type: string } | null = null;

await mock.module("@/client/hooks/use-libraries", () => ({
	useLibraryData: () => ({
		library: knownLibrary,
		allLibraries: knownLibrary ? [knownLibrary] : [],
		isLoading: false,
		error: libraryError,
		refetch: () => Promise.resolve(),
	}),
}));
await mock.module("@/pages/web/_libraries/components/use-library-logic", () => ({
	useLibraryLogic: () => ({}),
}));
function LibraryLayoutMock() {
	return <div>library layout</div>;
}

await mock.module("@/pages/web/_libraries/components/library-layout", () => ({
	LibraryLayout: LibraryLayoutMock,
}));

const { LibraryView } = await import("@/pages/web/_libraries/components/library-view");

afterEach(() => {
	cleanup();
	libraryError = null;
	knownLibrary = null;
});
registerDomSuite(() => mock.restore());

describe("library view gate", () => {
	test("a failed refetch with the library cached keeps the layout", () => {
		knownLibrary = { id: "lib-1", name: "Movies", type: "movies" };
		libraryError = new Error("refetch failed");
		const view = render(<LibraryView id="lib-1" libraryType="movies" />);

		expect(view.getByText("library layout")).toBeTruthy();
		expect(view.queryByText("Could not fetch the library.")).toBeNull();
	});

	test("a failed read with no known library shows the error state", () => {
		libraryError = new Error("load failed");
		const view = render(<LibraryView id="lib-1" libraryType="movies" />);

		expect(view.getByText("Could not fetch the library.")).toBeTruthy();
		expect(view.queryByText("library layout")).toBeNull();
	});

	test("a successful answer without the library still reads as not found", () => {
		const view = render(<LibraryView id="lib-1" libraryType="movies" />);

		expect(view.queryByText("library layout")).toBeNull();
		expect(view.queryByText("Could not fetch the library.")).toBeNull();
	});
});
