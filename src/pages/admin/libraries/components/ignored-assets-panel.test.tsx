import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** An unknown ignored-asset reason shows the translated fallback instead of the raw server code. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

beforeAll(async () => {
	await mock.module("@/client/hooks/use-libraries", () => ({
		useLibraryIgnoredAssets: () => ({
			data: [{ path: "/media", fileName: "movie.nfo", reason: "brand_new_reason" }],
			isLoading: false,
			isError: false,
			error: null,
			refetch: mock(() => Promise.resolve()),
		}),
	}));
});

const { IgnoredAssetsPanel } = await import("@/pages/admin/libraries/components/ignored-assets-panel");

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("ignored assets panel", () => {
	test("an unknown reason shows the translated fallback instead of the raw code", () => {
		const view = render(<IgnoredAssetsPanel libraryId="lib-1" onClose={() => undefined} />);

		expect(view.getByText("Unknown reason")).toBeTruthy();
		expect(view.queryByText("brand_new_reason")).toBeNull();
	});
});
