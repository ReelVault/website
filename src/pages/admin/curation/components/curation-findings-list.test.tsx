import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { CurationFinding } from "@reelvault/sdk/client";
import { cleanup, render } from "@testing-library/react";

import { findingKey } from "@/client/curation-payloads";
import { CurationFindingsList } from "@/pages/admin/curation/components/curation-findings-list";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Server-side filter params, selection payloads, dry-run output and stable curation codes. */

ensureDom();
overwriteGetLocale(() => "en");

afterAll(() => {
	unregisterDom();
});

afterEach(cleanup);

const finding = {
	libraryId: "lib-1",
	filePath: "/media/Show S01E01.mkv",
	fileName: "Show S01E01.mkv",
	source: "scan" as const,
	reason: "no_metadata_match" as const,
	status: "active" as const,
	blocked: false,
	mediaFileId: null,
	suspect: null,
	decodeErrors: null,
};

describe("curation bulk actions", () => {
	test("a finding's checkbox reflects the current selection", () => {
		const view = render(
			<CurationFindingsList
				items={[finding]}
				selected={new Set(["scan:/media/Show S01E01.mkv"])}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		const box = view.getByRole("checkbox", { name: "Select Show S01E01.mkv" }) as HTMLInputElement;
		expect(box.checked).toBe(true);
		view.unmount();
	});

	test("a decode finding shows its source and FFmpeg's messages", () => {
		const view = render(
			<CurationFindingsList
				items={[
					{
						...finding,
						source: "decode",
						reason: "decode_errors",
						mediaFileId: "file-1",
						decodeErrors: "[h264 @ 0x1] error while decoding MB 3 4",
					},
				]}
				selected={new Set()}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		expect(view.getByText("Decode check")).toBeTruthy();
		expect(view.getByText("FFmpeg reported decode errors")).toBeTruthy();
		expect(view.getByText("[h264 @ 0x1] error while decoding MB 3 4")).toBeTruthy();
		view.unmount();
	});

	test("an unknown scan reason shows the translated fallback instead of the raw code", () => {
		const view = render(
			<CurationFindingsList
				items={[{ ...finding, reason: "brand_new_reason" as unknown as CurationFinding["reason"] }]}
				selected={new Set()}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		expect(view.getByText("Unknown reason")).toBeTruthy();
		expect(view.queryByText("scan_reason_brand_new_reason")).toBeNull();
		view.unmount();
	});

	const otherFinding = { ...finding, filePath: "/media/Other S01E02.mkv", fileName: "Other S01E02.mkv" };

	test("a partial selection reports the mixed state on the header checkbox", () => {
		const view = render(
			<CurationFindingsList
				items={[finding, otherFinding]}
				selected={new Set([findingKey(finding)])}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		const header = view.getByRole("checkbox", { name: "Select all on this page" }) as HTMLInputElement;
		expect(header.checked).toBe(false);
		expect(header.indeterminate).toBe(true);
		view.unmount();
	});

	test("a full selection is checked without the mixed state", () => {
		const view = render(
			<CurationFindingsList
				items={[finding, otherFinding]}
				selected={new Set([findingKey(finding), findingKey(otherFinding)])}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		const header = view.getByRole("checkbox", { name: "Select all on this page" }) as HTMLInputElement;
		expect(header.checked).toBe(true);
		expect(header.indeterminate).toBe(false);
		view.unmount();
	});
});
