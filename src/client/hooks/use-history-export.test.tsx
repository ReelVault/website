import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { HistoryExport, HistoryExportQuery } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The browser only wraps the server's bytes in a Blob. Filters, formats, counts and the filename
 * all come from `/me/watched-history/export`; nothing in the UI parses or builds the export itself.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, renderHook, waitFor } = await import("@testing-library/react");

const csvBytes = new Uint8Array([77, 111, 118, 105, 101, 10]);
const csvExport: HistoryExport = {
	data: csvBytes,
	contentType: "text/csv; charset=utf-8",
	filename: "watch-history-2026-11-29.csv",
};
const jsonExport: HistoryExport = {
	data: new Uint8Array([123, 125, 10]),
	contentType: "application/json",
	filename: "watch-history-2026-11-29.json",
};

const exportCalls: Array<HistoryExportQuery | undefined> = [];
let exportResult: () => Promise<HistoryExport> = () => Promise.resolve(csvExport);

await mockClientResource({
	me: {
		exportHistory: (query?: HistoryExportQuery) => {
			exportCalls.push(query);

			return exportResult();
		},
	},
});

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const { useExportHistory } = await import("@/client/hooks/use-history-export");
const { HistoryExportSection } = await import("@/pages/user/history/components/history-export-section");

function wrapper({ children }: { children: ReactNode }) {
	return (
		<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
	);
}

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let createdBlobs: Blob[] = [];
let revokedUrls: string[] = [];
let clickedLinks: Array<{ href: string; download: string }> = [];
let connectedAtClick: boolean[] = [];
let clickSpy: { mockRestore: () => void } | undefined;

beforeAll(() => ensureDom());
beforeEach(() => {
	ensureDom();
	exportCalls.length = 0;
	toastErrors.length = 0;
	createdBlobs = [];
	revokedUrls = [];
	clickedLinks = [];
	connectedAtClick = [];
	exportResult = () => Promise.resolve(csvExport);

	Object.defineProperty(URL, "createObjectURL", {
		configurable: true,
		writable: true,
		value: (blob: Blob) => {
			createdBlobs.push(blob);

			return "blob:history-export";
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
		connectedAtClick.push(this.isConnected);
	});
});
afterEach(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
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

async function bytesOf(blob: Blob): Promise<number[]> {
	return [...new Uint8Array(await blob.arrayBuffer())];
}

describe("watch history export", () => {
	test("requests CSV and saves the server's bytes under the server's filename", async () => {
		const { result } = renderHook(() => useExportHistory(), { wrapper });
		act(() => result.current.exportHistory({ format: "csv" }));

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(exportCalls).toEqual([{ format: "csv" }]);
		expect(clickedLinks[0]?.download).toBe(csvExport.filename);
		expect(createdBlobs).toHaveLength(1);
		expect(createdBlobs[0]?.type).toBe(csvExport.contentType);
		expect(await bytesOf(createdBlobs[0] as Blob)).toEqual([...csvBytes]);
		expect(connectedAtClick).toEqual([true]);
		await waitFor(() => expect(revokedUrls).toEqual(["blob:history-export"]));
	});

	test("requests JSON instead of generating it in the browser", async () => {
		exportResult = () => Promise.resolve(jsonExport);
		const { result } = renderHook(() => useExportHistory(), { wrapper });
		act(() => result.current.exportHistory({ format: "json" }));

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(exportCalls).toEqual([{ format: "json" }]);
		expect(clickedLinks[0]?.download).toBe(jsonExport.filename);
		expect(createdBlobs[0]?.type.startsWith(jsonExport.contentType)).toBe(true);
		expect(await bytesOf(createdBlobs[0] as Blob)).toEqual([...jsonExport.data]);
	});

	test("passes an optional date range through to the server", async () => {
		const { result } = renderHook(() => useExportHistory(), { wrapper });
		act(() => result.current.exportHistory({ format: "csv", from: "2026-01-01", to: "2026-01-31" }));

		await waitFor(() => expect(exportCalls).toEqual([{ format: "csv", from: "2026-01-01", to: "2026-01-31" }]));
		await waitFor(() => expect(clickedLinks).toHaveLength(1));
	});

	test("with no query the whole history is exported", async () => {
		const { result } = renderHook(() => useExportHistory(), { wrapper });
		act(() => result.current.exportHistory());

		await waitFor(() => expect(exportCalls).toEqual([undefined]));
		await waitFor(() => expect(clickedLinks).toHaveLength(1));
	});

	test("a failed export shows a translated error and does not start a download", async () => {
		const failure = new Error("export unavailable");
		exportResult = () => Promise.reject(failure);
		const { result } = renderHook(() => useExportHistory(), { wrapper });
		act(() => result.current.exportHistory({ format: "csv" }));

		await waitFor(() => expect(toastErrors).toHaveLength(1));
		expect(toastErrors[0]?.message).toBe(m.user_history_export_failed());
		expect(toastErrors[0]?.error).toBe(failure);
		expect(clickedLinks).toEqual([]);
		expect(createdBlobs).toEqual([]);
	});

	test("both format buttons are disabled and show progress while a request is pending", async () => {
		let resolveExport: ((value: HistoryExport) => void) | undefined;
		exportResult = () =>
			new Promise<HistoryExport>((resolve) => {
				resolveExport = resolve;
			});
		const view = render(<HistoryExportSection />, { wrapper });
		const csvButton = () => view.getByRole("button", { name: m.user_history_export_csv() }) as HTMLButtonElement;
		const jsonButton = () => view.getByRole("button", { name: m.user_history_export_json() }) as HTMLButtonElement;

		expect(csvButton().disabled).toBe(false);
		fireEvent.click(csvButton());

		await waitFor(() => expect(exportCalls).toEqual([{ format: "csv" }]));
		await waitFor(() => expect(csvButton().disabled).toBe(true));
		expect(jsonButton().disabled).toBe(true);
		expect(csvButton().getAttribute("aria-busy")).toBe("true");
		expect(view.getAllByText(m.user_history_exporting())).toHaveLength(2);

		await act(async () => {
			resolveExport?.(csvExport);
			await Promise.resolve();
		});
		await waitFor(() => expect(csvButton().disabled).toBe(false));
	});
});
