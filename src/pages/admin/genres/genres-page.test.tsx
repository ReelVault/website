import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A failed refetch of the genre list (a stale remount past the stale time)
 * must keep the cached chips instead of swapping them for the error screen;
 * only a read that never delivered data is the error state.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

let genresError: Error | null = null;
let genresHasData = true;

await mock.module("@/client/hooks/use-admin-genres", () => ({
	useAdminGenres: () => ({
		genres: [{ id: "genre-1", name: "Drama" }],
		total: 1,
		totalPages: 1,
		hasData: genresHasData,
		isLoading: false,
		error: genresError,
		refetch: () => Promise.resolve(),
	}),
}));

const { default: AdminGenresPage } = await import("@/pages/admin/genres/genres-page");

afterEach(() => {
	cleanup();
	genresError = null;
	genresHasData = true;
});
registerDomSuite(() => mock.restore());

describe("admin genres page", () => {
	test("a failed refetch with cached genres keeps the chips", () => {
		genresError = new Error("refetch failed");
		const view = render(<AdminGenresPage />);

		expect(view.getByText("Drama")).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a failed read without cached data shows the error state", () => {
		genresError = new Error("load failed");
		genresHasData = false;
		const view = render(<AdminGenresPage />);

		expect(view.getByText("Could not load data")).toBeTruthy();
		expect(view.queryByText("Drama")).toBeNull();
	});
});
