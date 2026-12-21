import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { BACKUP_UPLOAD_TIMEOUT_MS, backupUploadTimeoutMs, useAdminBackups } = await import("@/client/hooks/use-admin-backups");

afterEach(cleanup);
registerDomSuite(() => mock.restore());

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

describe("backup upload transport", () => {
	test("uses a long upload timeout and aborts the in-flight request on cancel", async () => {
		let uploadedSignal: AbortSignal | undefined;
		const upload = spyOn(reelvault.admin.database, "uploadBackup").mockImplementation(
			(_file, options) =>
				new Promise((_resolve, reject) => {
					uploadedSignal = options?.signal;
					options?.signal?.addEventListener("abort", () => {
						const abortError = new Error("Aborted");
						abortError.name = "AbortError";
						reject(abortError);
					});
				}),
		);
		const listBackups = spyOn(reelvault.admin.database, "listBackups").mockResolvedValue([]);
		const { result } = renderHook(() => useAdminBackups(), { wrapper });

		result.current.uploadBackupMutation.mutate(new File(["sqlite"], "backup.sqlite"));

		await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
		expect(upload.mock.calls[0]?.[1]).toMatchObject({ timeoutMs: BACKUP_UPLOAD_TIMEOUT_MS });
		expect(uploadedSignal).toBeInstanceOf(AbortSignal);
		expect(uploadedSignal?.aborted).toBe(false);

		result.current.cancelBackupUpload();

		expect(uploadedSignal?.aborted).toBe(true);
		await waitFor(() => expect(result.current.uploadBackupMutation.isError).toBe(true));
		listBackups.mockRestore();
	});

	test("uses a five-minute budget rather than the default request timeout", () => {
		expect(BACKUP_UPLOAD_TIMEOUT_MS).toBe(300_000);
	});
});

describe("backup upload timeout scaling", () => {
	test("keeps the five-minute floor for small backups and grows for multi-gigabyte files", () => {
		expect(backupUploadTimeoutMs(1024)).toBe(BACKUP_UPLOAD_TIMEOUT_MS);
		expect(backupUploadTimeoutMs(2 * 1024 ** 3)).toBe(2048 * 1000);
		expect(backupUploadTimeoutMs(16 * 1024 ** 3)).toBe(16384 * 1000);
	});
});
