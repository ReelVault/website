import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

ensureDom();
overwriteGetLocale(() => "en");

const navigate = mock(() => Promise.resolve());
const refetch = mock(() => Promise.resolve());
let admin = false;
let libraries: {
	data: { data: Array<{ id: string }> } | undefined;
	isLoading: boolean;
	isError: boolean;
	error: Error | null;
	refetch: () => Promise<void>;
};

function resetState() {
	admin = false;
	libraries = { data: undefined, isLoading: false, isError: false, error: null, refetch };
	navigate.mockClear();
	refetch.mockClear();
}

resetState();

await mockRouter({ useNavigate: () => navigate });
await mock.module("@/client/hooks/use-libraries", () => ({
	useLibrariesQuery: () => libraries,
}));
const viewer = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewer,
	useIsAdmin: () => admin,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { RedirectToFirstLibrary } = await import("@/pages/web/_libraries/components/redirect-to-first-library");
const { LIBRARY_DETAIL_ROUTES } = await import("@/utils/library-kind");

afterEach(() => {
	cleanup();
	resetState();
});
registerDomSuite(() => mock.restore());

describe("RedirectToFirstLibrary", () => {
	test("opens the first library when one exists", async () => {
		libraries.data = { data: [{ id: "lib-1" }] };
		render(<RedirectToFirstLibrary libraryType="movies" />);

		await Promise.resolve();
		expect(navigate).toHaveBeenCalledWith({
			to: LIBRARY_DETAIL_ROUTES.movies,
			params: { id: "lib-1" },
			replace: true,
		});
	});

	test("an administrator with no libraries gets a direct link to add one", () => {
		admin = true;
		libraries.data = { data: [] };
		const view = render(<RedirectToFirstLibrary libraryType="movies" />);

		expect(view.getByText(m.web_no_libraries())).toBeTruthy();
		expect(view.getByText(m.admin_libraries_empty_desc())).toBeTruthy();
		const link = view.getByRole("link", { name: m.admin_libraries_add_first_library() });
		expect(link.getAttribute("href")).toBe("/admin/libraries");
	});

	test("a non-administrator with no libraries is told to ask the administrator", () => {
		libraries.data = { data: [] };
		const view = render(<RedirectToFirstLibrary libraryType="movies" />);

		expect(view.getByText(m.web_no_libraries())).toBeTruthy();
		expect(view.getByText(m.web_add_library_first())).toBeTruthy();
		expect(view.queryByRole("link", { name: m.admin_libraries_add_first_library() })).toBeNull();
	});

	test("a settled query without data shows the empty state instead of Opening library forever", () => {
		const view = render(<RedirectToFirstLibrary libraryType="movies" />);

		expect(view.getByText(m.web_no_libraries())).toBeTruthy();
		expect(view.queryByText(m.web_opening_library())).toBeNull();
		expect(view.queryByText(m.web_loading_library())).toBeNull();
	});

	test("a failed read shows the retryable error state", () => {
		libraries.isError = true;
		libraries.error = new Error("offline");
		const view = render(<RedirectToFirstLibrary libraryType="movies" />);

		expect(view.getByText(m.web_libraries_fetch_failed())).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		expect(refetch).toHaveBeenCalledTimes(1);
	});
});
