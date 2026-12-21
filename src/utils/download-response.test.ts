import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The authenticated download helper: the SDK request supplies credentials and
 * errors, the server supplies the bytes and (via Content-Disposition) the
 * filename, and the helper only wraps the blob in a browser download. A
 * failed request must toast and never start a download.
 */

overwriteGetLocale(() => "en");
ensureDom();

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const { downloadResponse } = await import("./download-response");

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let createdBlobs: Blob[] = [];
let revokedUrls: string[] = [];
let clickedLinks: Array<{ href: string; download: string }> = [];
let clickObservations: Array<{ connected: boolean; revokedBeforeClick: number }> = [];
let clickSpy: { mockRestore: () => void } | undefined;

const nextTask = () =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});

function responseWith(body: string, headers: Record<string, string> = {}, status = 200): Response {
	return new Response(body, { status, headers });
}

beforeAll(() => ensureDom());
beforeEach(() => {
	ensureDom();
	toastErrors.length = 0;
	createdBlobs = [];
	revokedUrls = [];
	clickedLinks = [];
	clickObservations = [];

	Object.defineProperty(URL, "createObjectURL", {
		configurable: true,
		writable: true,
		value: (blob: Blob) => {
			createdBlobs.push(blob);

			return "blob:download";
		},
	});
	Object.defineProperty(URL, "revokeObjectURL", {
		configurable: true,
		writable: true,
		value: (url: string) => {
			revokedUrls.push(url);
		},
	});
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedLinks.push({ href: this.href, download: this.download });
		clickObservations.push({ connected: this.isConnected, revokedBeforeClick: revokedUrls.length });
	});
});
afterEach(async () => {
	await nextTask();
	clickSpy?.mockRestore();
});
registerDomSuite(() => {
	if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
	else Reflect.deleteProperty(URL, "createObjectURL");
	if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
	else Reflect.deleteProperty(URL, "revokeObjectURL");
	mock.restore();
});

describe("downloadResponse", () => {
	test("saves the response bytes under the server's Content-Disposition filename and revokes the object URL", async () => {
		await downloadResponse(
			Promise.resolve(
				responseWith("a,b\n1,2\n", {
					"content-disposition": 'attachment; filename="audit-2026-01-01.csv"',
					"content-type": "text/csv; charset=utf-8",
				}),
			),
			{ fallbackFilename: "audit-export.csv" },
		);

		expect(clickedLinks).toHaveLength(1);
		expect(clickedLinks[0]?.href).toContain("blob:download");
		expect(clickedLinks[0]?.download).toBe("audit-2026-01-01.csv");
		expect(createdBlobs).toHaveLength(1);
		expect(createdBlobs[0]?.type).toBe("text/csv; charset=utf-8");
		expect(await createdBlobs[0]?.text()).toBe("a,b\n1,2\n");
		expect(clickObservations).toEqual([{ connected: true, revokedBeforeClick: 0 }]);
		expect(revokedUrls).toEqual([]);
		await nextTask();
		expect(revokedUrls).toEqual(["blob:download"]);
		expect(toastErrors).toEqual([]);
	});

	test("decodes an RFC 5987 filename* and unescapes a quoted filename with an escaped quote", async () => {
		await downloadResponse(
			Promise.resolve(responseWith("x", { "content-disposition": "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9%202026.csv" })),
		);
		await downloadResponse(Promise.resolve(responseWith("x", { "content-disposition": String.raw`attachment; filename="a\"b.zip"` })));

		expect(clickedLinks.map((link) => link.download)).toEqual(["résumé 2026.csv", 'a"b.zip']);
	});

	test("falls back to the caller's filename when the response carries no Content-Disposition", async () => {
		await downloadResponse(Promise.resolve(responseWith("backup-bytes")), { fallbackFilename: "backup-2026.sqlite" });

		expect(clickedLinks).toHaveLength(1);
		expect(clickedLinks[0]?.href).toContain("blob:download");
		expect(clickedLinks[0]?.download).toBe("backup-2026.sqlite");
	});

	test("a rejected request toasts the generic download error and does not start a download", async () => {
		const failure = new Error("network down");
		await downloadResponse(Promise.reject(failure));

		expect(toastErrors).toEqual([{ message: m.download_failed(), error: failure }]);
		expect(clickedLinks).toEqual([]);
		expect(createdBlobs).toEqual([]);
	});

	test("a non-OK response toasts the caller's error message and does not start a download", async () => {
		await downloadResponse(Promise.resolve(responseWith("nope", {}, 404)), { errorMessage: "Could not download the backup." });

		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe("Could not download the backup.");
		expect(clickedLinks).toEqual([]);
		expect(createdBlobs).toEqual([]);
	});
});
