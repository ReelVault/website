import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Both copy buttons on a path row are icon-only; each must carry an accessible
 * name, not just a hover `title`.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

const { cleanup, render } = await import("@testing-library/react");
const { LibraryPathRow } = await import("@/pages/admin/libraries/components/library-path-row");

afterEach(() => cleanup());

type PathParam = Parameters<typeof LibraryPathRow>[0]["path"];

const path = {
	id: "path-1",
	libraryId: "library-1",
	path: "/media/movies",
	isActive: true,
	stableKey: "stable-key-123456",
	metadataStorageMode: null,
	fileCount: 3,
	totalSize: 100,
} as unknown as PathParam;

describe("library path row copy buttons", () => {
	test("the stable-key copy button exposes its name to assistive technology", () => {
		const view = render(<LibraryPathRow libraryId="library-1" path={path} isPathScanning={false} onPathScan={() => undefined} />);

		expect(view.getByRole("button", { name: "Copy stable key" })).toBeTruthy();
	});
});
