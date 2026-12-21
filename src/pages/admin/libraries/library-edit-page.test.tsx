import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The edit page resolves its library through the libraries list. A failed
 * list request must read as an error with a retry, never as "Library not
 * found" — only a successful answer without the library is a missing one.
 * The same holds for the second read on the page, path health: a failed
 * health read shows its own error with a retry instead of a clean form.
 */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let librariesList: Array<{ id: string; name: string }> = [];
let librariesHasData = false;
let librariesLoading = false;
let librariesError: Error | null = null;
let refetchCalls = 0;
let healthError: Error | null = null;
let healthRefetchCalls = 0;

await mock.module("@/client/hooks/use-libraries", () => ({
	useAdminLibraries: () => ({
		libraries: librariesList,
		hasData: librariesHasData,
		isLoading: librariesLoading,
		error: librariesError,
		refetch: () => {
			refetchCalls++;

			return Promise.resolve();
		},
	}),
	useLibraryHealth: () => ({
		data: undefined,
		isError: healthError !== null,
		error: healthError,
		refetch: () => {
			healthRefetchCalls++;

			return Promise.resolve();
		},
	}),
}));

function MockAdminBackLink({ label }: { label: string }) {
	return <span>{label}</span>;
}

function MockAdminEditorLoadingFrame({ label }: { label: string }) {
	return <div>{label}</div>;
}

function MockAdminEditorPage({ children }: { children: ReactNode }) {
	return <div>{children}</div>;
}

function MockEditorMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
	return (
		<div>
			{message}
			{onRetry && (
				<button type="button" onClick={onRetry}>
					Try again
				</button>
			)}
		</div>
	);
}

function MockEditLibraryForm() {
	return <div>Edit library form</div>;
}

await mock.module("@/pages/admin/admin-ui", () => ({
	AdminBackLink: MockAdminBackLink,
	AdminEditorLoadingFrame: MockAdminEditorLoadingFrame,
	AdminEditorPage: MockAdminEditorPage,
	EditorMessage: MockEditorMessage,
}));

await mock.module("@/pages/admin/libraries/components/edit-library-form", () => ({
	EditLibraryForm: MockEditLibraryForm,
}));

await mockRouter({
	useNavigate: () => () => Promise.resolve(),
	useParams: () => ({ id: "lib-1" }),
});

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: LibraryEditPage } = await import("@/pages/admin/libraries/library-edit-page");

beforeEach(() => {
	librariesList = [];
	librariesHasData = false;
	librariesLoading = false;
	librariesError = null;
	refetchCalls = 0;
	healthError = null;
	healthRefetchCalls = 0;
});
afterEach(cleanup);
registerDomSuite(() => mock.restore());
afterAll(() => unregisterDom());

describe("library edit page", () => {
	test("a failed libraries request shows an error with a retry, not a missing library", async () => {
		librariesError = new Error("libraries request failed");
		const view = render(<LibraryEditPage />);

		expect(view.getByText("Could not fetch libraries")).toBeTruthy();
		expect(view.queryByText("Library not found.")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("a successful answer without the library still reads as not found", () => {
		const view = render(<LibraryEditPage />);

		expect(view.getByText("Library not found.")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("a listed library opens the edit form", () => {
		librariesList = [{ id: "lib-1", name: "Movies" }];
		librariesHasData = true;
		const view = render(<LibraryEditPage />);

		expect(view.getByText("Edit library form")).toBeTruthy();
		expect(view.queryByText("Library not found.")).toBeNull();
	});

	// A failed refetch with the list cached (the editor's own save invalidates
	// it) must keep the form mounted under a retry banner, not swap it out.
	test("a failed refetch with the list cached keeps the form under a retry banner", async () => {
		librariesList = [{ id: "lib-1", name: "Movies" }];
		librariesHasData = true;
		librariesError = new Error("refetch failed");
		const view = render(<LibraryEditPage />);

		expect(view.getByText("Edit library form")).toBeTruthy();
		expect(view.getByText("Could not fetch libraries")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("a failed path-health read shows an error with a retry above the still-open form", async () => {
		librariesList = [{ id: "lib-1", name: "Movies" }];
		librariesHasData = true;
		healthError = new Error("health request failed");
		const view = render(<LibraryEditPage />);

		expect(view.getByText("Could not fetch library path health")).toBeTruthy();
		expect(view.getByText("Edit library form")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(healthRefetchCalls).toBe(1));
	});
});
