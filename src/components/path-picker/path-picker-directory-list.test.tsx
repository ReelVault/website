import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import type { AdminFilesystemBrowse } from "./path-picker-types";

/** Reopening the picker refetches the current directory; a failed refetch keeps the cached listing. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");

function StubScrollArea({ children }: { children: React.ReactNode }) {
	return <div>{children}</div>;
}

await mock.module("@/components/ui/scroll-area", () => ({
	ScrollArea: StubScrollArea,
}));

const { PathPickerDirectoryList } = await import("@/components/path-picker/path-picker-directory-list");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function noop() {
	// No action needed in this test mock.
}

const BROWSE: AdminFilesystemBrowse = {
	currentPath: "/srv/media",
	parentPath: "/srv",
	directories: [{ name: "movies", path: "/srv/media/movies" }],
	exists: true,
};

function renderList(overrides: Partial<Parameters<typeof PathPickerDirectoryList>[0]> = {}) {
	return render(
		<PathPickerDirectoryList
			data={undefined}
			isPending={false}
			isError={false}
			error={null}
			onRetry={noop}
			onNavigate={noop}
			{...overrides}
		/>,
	);
}

describe("path picker directory list states", () => {
	test("shows the error state when the directory failed without data", () => {
		const view = renderList({ isError: true, error: new Error("boom") });

		expect(view.getByText("Could not list directories.")).toBeTruthy();
		expect(view.queryByText("movies")).toBeNull();
	});

	test("keeps the cached directories when a refetch fails with data present", () => {
		const view = renderList({ data: BROWSE, isError: true, error: new Error("boom") });

		expect(view.getByText("movies")).toBeTruthy();
		expect(view.queryByText("Could not list directories.")).toBeNull();
	});
});
