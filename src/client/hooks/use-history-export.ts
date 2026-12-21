import type { HistoryExport, HistoryExportQuery } from "@reelvault/sdk/client";
import { useMutation } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { saveBlobAsDownload } from "@/utils/download-response";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";

/** The server owns the export: its bytes, content type and filename go straight to the browser. */
function downloadExport({ data, contentType, filename }: HistoryExport): void {
	saveBlobAsDownload(new Blob([new Uint8Array(data)], { type: contentType }), filename);
}

export function useExportHistory() {
	const mutation = useMutation({
		mutationFn: async (query?: HistoryExportQuery) => {
			const result = await reelvault.me.exportHistory(query);
			downloadExport(result);

			return result;
		},
		onError: (error: unknown) => toastError(m.user_history_export_failed(), error),
	});

	return {
		exportHistory: mutation.mutate,
		isExporting: mutation.isPending,
	};
}
