import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The backup download goes through the SDK's raw `downloadBackup` (which
 * sends the admin session cookie) and the shared blob-download helper, with
 * the backup's own file name as the fallback download name.
 */

ensureDom();
overwriteGetLocale(() => "en");

const downloadCalls: string[] = [];
let downloadResult: () => Promise<Response> = () =>
	Promise.resolve(new Response("sqlite-bytes", { headers: { "content-disposition": 'attachment; filename="backup-2026-12-01.sqlite"' } }));

await mockClientResource({
	admin: {
		database: {
			downloadBackup: (fileName: string) => {
				downloadCalls.push(fileName);

				return downloadResult();
			},
		},
	},
});

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { DatabaseBackupCard } = await import("./database-backup-card");

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let createdBlobs: Blob[] = [];
let revokedUrls: string[] = [];
let clickedLinks: Array<{ href: string; download: string }> = [];
let clickSpy: { mockRestore: () => void } | undefined;

beforeAll(() => ensureDom());
beforeEach(() => {
	ensureDom();
	downloadCalls.length = 0;
	createdBlobs = [];
	revokedUrls = [];
	clickedLinks = [];
	downloadResult = () =>
		Promise.resolve(
			new Response("sqlite-bytes", { headers: { "content-disposition": 'attachment; filename="backup-2026-12-01.sqlite"' } }),
		);

	Object.defineProperty(URL, "createObjectURL", {
		configurable: true,
		writable: true,
		value: (blob: Blob) => {
			createdBlobs.push(blob);

			return "blob:backup-download";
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
	});
});
afterEach(() => {
	clickSpy?.mockRestore();
	cleanup();
});
registerDomSuite(() => {
	if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
	else Reflect.deleteProperty(URL, "createObjectURL");
	if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
	else Reflect.deleteProperty(URL, "revokeObjectURL");
	mock.restore();
});

const backup = {
	fileName: "backup-2026-11-30.sqlite",
	filePath: "/backups/backup-2026-11-30.sqlite",
	createdAt: "2026-11-30T10:00:00Z",
	sizeBytes: 1234,
	manifestStatus: "valid" as const,
};

describe("database backup card download", () => {
	test("downloads through the SDK with the backup file name and saves under the server filename", async () => {
		const view = render(
			<DatabaseBackupCard
				backup={backup}
				isPending={false}
				onDelete={() => undefined}
				onPreview={() => undefined}
				restorePending={false}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Download" }));

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(downloadCalls).toEqual(["backup-2026-11-30.sqlite"]);
		expect(clickedLinks[0]?.download).toBe("backup-2026-12-01.sqlite");
		expect(createdBlobs).toHaveLength(1);
		expect(await createdBlobs[0]?.text()).toBe("sqlite-bytes");
		expect(revokedUrls).toEqual(["blob:backup-download"]);
	});

	test("uses the backup file name when the response has no Content-Disposition", async () => {
		downloadResult = () => Promise.resolve(new Response("sqlite-bytes"));
		const view = render(
			<DatabaseBackupCard
				backup={backup}
				isPending={false}
				onDelete={() => undefined}
				onPreview={() => undefined}
				restorePending={false}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Download" }));

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(downloadCalls).toEqual(["backup-2026-11-30.sqlite"]);
		expect(clickedLinks[0]?.download).toBe("backup-2026-11-30.sqlite");
	});
});
