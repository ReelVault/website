import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { CurationItemResult } from "@reelvault/sdk/client";
import { cleanup, render } from "@testing-library/react";

import { CurationResultList } from "@/pages/admin/curation/components/curation-result-list";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Server-side filter params, selection payloads, dry-run output and stable curation codes. */

ensureDom();
overwriteGetLocale(() => "en");

afterAll(() => {
	unregisterDom();
});

afterEach(cleanup);

describe("curation bulk actions", () => {
	test("dry-run results show each path's own outcome and code", () => {
		const view = render(
			<CurationResultList
				results={[
					{ id: "/media/Show S01E01.mkv", status: "ok", mediaFileId: null },
					{ id: "/media/Missing.mkv", status: "error", code: "admin.curation.finding_not_found" },
				]}
			/>,
		);

		expect(view.getAllByText("OK")).toHaveLength(1);
		expect(view.getByText("/media/Missing.mkv")).toBeTruthy();
		expect(view.getByText("The finding for this path no longer exists.")).toBeTruthy();
		view.unmount();
	});

	test("an unknown server code shows the translated fallback instead of the raw code", () => {
		const view = render(
			<CurationResultList
				results={[
					{
						id: "/media/New.mkv",
						status: "error",
						code: "admin.curation.brand_new_error" as unknown as CurationItemResult["code"],
					},
				]}
			/>,
		);

		expect(view.getByText("Unknown error")).toBeTruthy();
		expect(view.queryByText("admin.curation.brand_new_error")).toBeNull();
		view.unmount();
	});
});
