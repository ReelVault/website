import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { LibraryWithRelations } from "@reelvault/sdk/common";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Every library card repeats the Files link and the more-options menu; both
 * must be named by the library they act on, like the edit button already is.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();

const { cleanup, render } = await import("@testing-library/react");
const { LibraryCardHeader } = await import("@/pages/admin/libraries/components/library-card-header");

const noop = () => undefined;

function library(): LibraryWithRelations {
	return {
		id: "lib-1",
		name: "Films",
		type: "movies",
		imageId: null,
		icon: null,
		configuration: {
			sidecarFlavor: "reelvault",
			metadataLanguage: null,
			metadataStorageMode: "database",
		},
		sortOrder: 0,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		paths: [],
	};
}

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("library card header accessible names", () => {
	test("the Files link and more-options menu are named by the library", () => {
		const view = render(
			<LibraryCardHeader
				lib={library()}
				onScan={noop}
				onEdit={noop}
				onDelete={noop}
				onCheckErrors={noop}
				onShowIgnoredAssets={noop}
				onShowScanFindings={noop}
			/>,
		);

		expect(view.getByRole("link", { name: "Show files in library Films" })).toBeTruthy();
		expect(view.getByRole("button", { name: "More options for library Films" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Copy full library ID of library Films" })).toBeTruthy();
		expect(view.queryByRole("link", { name: "Files" })).toBeNull();
		expect(view.queryByRole("button", { name: "More options" })).toBeNull();
		expect(view.queryByRole("button", { name: "Copy full library ID" })).toBeNull();
	});
});
