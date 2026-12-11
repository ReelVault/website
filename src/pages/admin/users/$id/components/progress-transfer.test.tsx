import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { ProgressTransferBody } from "@reelvault/sdk/client";
import { render } from "@testing-library/react";
import { reelvault } from "@/client/client";
import { ProgressTransferCountsGrid } from "@/pages/admin/users/$id/components/progress-transfer-counts-grid";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { translateByKey } from "@/utils/translate-error";

/** The transfer's request shapes, preview counts and stable error-code translations. */

ensureDom();
overwriteGetLocale(() => "en");

const originalFetch = globalThis.fetch;
const requests: Array<{ method: string; url: string; body: string }> = [];

function urlOf(input: string | URL | Request): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

const counts = {
	progressCopied: 12,
	progressUpdated: 3,
	progressSkipped: 1,
	historyCopied: 9,
	historyUpdated: 2,
	historySkipped: 4,
	sourceProgressDeleted: 0,
	sourceHistoryDeleted: 0,
};

globalThis.fetch = mock((input: string | URL | Request, init?: RequestInit) => {
	requests.push({
		method: init?.method ?? "GET",
		url: urlOf(input),
		body: typeof init?.body === "string" ? init.body : "",
	});

	return Promise.resolve(
		new Response(
			JSON.stringify({
				sourceProfileId: "source-1",
				targetProfileId: "target-1",
				metadataId: "series-1",
				mode: "copy",
				collisionRule: "newest_watched_at_wins",
				applied: true,
				dryRun: true,
				counts,
			}),
			{ status: 200, headers: { "content-type": "application/json" } },
		),
	);
}) as unknown as typeof fetch;

afterAll(() => {
	globalThis.fetch = originalFetch;
	unregisterDom();
});

beforeEach(() => {
	requests.length = 0;
});

const body: ProgressTransferBody = {
	sourceProfileId: "source-1",
	targetProfileId: "target-1",
	metadataId: "series-1",
	mode: "copy",
};

describe("admin progress transfer", () => {
	test("preview sends the exact server body to the preview endpoint", async () => {
		const result = await reelvault.admin.previewProgressTransfer("user-7", body);

		expect(result.counts).toEqual(counts);
		expect(result.dryRun).toBe(true);
		expect(requests).toHaveLength(1);
		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/users/user-7/profiles/progress-transfer/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual(body);
	});

	test("confirm sends the same body to the write endpoint", async () => {
		const move = { ...body, mode: "move" as const };
		await reelvault.admin.transferProgress("user-7", move);

		expect(requests[0]?.url).toContain("/admin/users/user-7/profiles/progress-transfer");
		expect(requests[0]?.url).not.toContain("/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual(move);
	});

	test("preview renders every server count", () => {
		const view = render(<ProgressTransferCountsGrid counts={counts} />);

		expect(view.getByText("Progress added").nextElementSibling?.textContent).toBe("12");
		expect(view.getByText("History updated").nextElementSibling?.textContent).toBe("2");
		expect(view.getByText("Source progress removed").nextElementSibling?.textContent).toBe("0");
	});

	test("stable transfer failures are translated with their server parameters", () => {
		expect(translateByKey("progress_transfer.same_profile")).toBe("The source and target profiles must be different.");
		expect(translateByKey("progress_transfer.foreign_profile", { profileId: "p-2" })).toBe("Profile p-2 does not belong to this account.");
		expect(translateByKey("progress_transfer.foreign_series", { metadataId: "m-3" })).toBe("Series m-3 was not found on this server.");
		expect(translateByKey("progress_transfer.no_progress")).toBe("The source profile has no progress for this series.");
	});
});
