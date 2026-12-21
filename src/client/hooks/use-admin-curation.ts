import type { CurationBlockBody, CurationIgnoreBody, CurationImportBody, CurationMatchBody } from "@reelvault/sdk/client";
import { keepPreviousData, skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { m } from "@/paraglide/messages";
import type { CurationPageSearch } from "@/types/search-params";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { toCurationQuery } from "../curation-payloads";
import { pollWhile } from "../utils/poll-while";
import { adminKeys, mediaKeys, metadataKeys } from "../utils/query-keys";
import { TERMINAL_OPERATION_STATUSES } from "../utils/worker-status";

export const adminCurationQueryOptions = (filters: CurationPageSearch) => ({
	queryKey: adminKeys.curationFindings(filters),
	queryFn: () => reelvault.admin.sidecars.listCurationFindings(toCurationQuery(filters)),
	placeholderData: keepPreviousData,
	staleTime: 30_000,
});

export function useCurationFindings(filters: CurationPageSearch) {
	return useQuery(adminCurationQueryOptions(filters));
}

/** Preview is read-only; applied mutations invalidate the paged findings and the catalog views they change. */
export function useCurationMatch() {
	const queryClient = useQueryClient();

	const previewMutation = useMutation({
		mutationFn: (body: CurationMatchBody) => reelvault.admin.sidecars.bulkMatchCurationFindings(body),
		onError: (error) => toastError(m.toast_admin_curation_preview_failed(), error),
	});

	const applyMutation = useMutation({
		mutationFn: (body: CurationMatchBody) => reelvault.admin.sidecars.bulkMatchCurationFindings({ ...body, dryRun: false }),
		onSuccess: async () => {
			toast.success(m.toast_admin_curation_match_done());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() }),
				queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
		},
		onError: (error) => toastError(m.toast_admin_curation_match_failed(), error),
	});

	return { previewMutation, applyMutation };
}

export function useCurationBlock() {
	const queryClient = useQueryClient();

	const blockMutation = useMutation({
		mutationFn: (body: CurationBlockBody) => reelvault.admin.sidecars.bulkBlockCurationPaths({ ...body, dryRun: false }),
		onSuccess: async () => {
			toast.success(m.toast_admin_curation_block_done());
			await queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() });
		},
		onError: (error) => toastError(m.toast_admin_curation_block_failed(), error),
	});

	return { blockMutation };
}

export function useCurationImport() {
	const queryClient = useQueryClient();

	const importMutation = useMutation({
		mutationFn: (body: CurationImportBody) => reelvault.admin.sidecars.importCurationFinding(body),
		onSuccess: async () => {
			toast.success(m.toast_admin_curation_import_done());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() }),
				queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
		},
		onError: (error) => toastError(m.toast_admin_curation_import_failed(), error),
	});

	return { importMutation };
}

export function useCurationIgnore() {
	const queryClient = useQueryClient();

	const ignoreMutation = useMutation({
		mutationFn: (body: CurationIgnoreBody) => reelvault.admin.sidecars.bulkIgnoreCurationFindings(body),
		onSuccess: async (_data, body) => {
			toast.success(body.ignored ? m.toast_admin_curation_ignore_done() : m.toast_admin_curation_restore_done());
			await queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() });
		},
		onError: (error) => toastError(m.toast_admin_curation_ignore_failed(), error),
	});

	return { ignoreMutation };
}

/** Provider matches for a scan finding's parsed title. Mount it only when the admin asks, so the search runs on request. */
export function useCurationCandidates(libraryId: string, filePath: string) {
	return useQuery({
		queryKey: adminKeys.curationCandidates(libraryId, filePath),
		queryFn: () => reelvault.admin.sidecars.listCurationCandidates({ libraryId, filePath }),
		staleTime: 60_000,
	});
}

/**
 * The audit and the decode check run in the background and write into the queue. The
 * started operation is polled until it ends, then the list is refetched with its results.
 */
export function useCurationRuns() {
	const queryClient = useQueryClient();
	const [operationId, setOperationId] = useState<string | null>(null);

	const onQueued = (operation: { operationId: string }) => {
		setOperationId(operation.operationId);
		toast.success(m.toast_admin_curation_run_queued());
	};
	const auditMutation = useMutation({
		mutationFn: () => reelvault.admin.sidecars.runCurationAudit(),
		onSuccess: async (operation) => {
			onQueued(operation);
			// The queued run is a new worker operation; its list must include it.
			await queryClient.invalidateQueries({ queryKey: adminKeys.workerOperations() });
		},
		onError: (error) => toastError(m.toast_admin_curation_run_failed(), error),
	});
	const decodeCheckMutation = useMutation({
		mutationFn: (libraryIds: string[]) => reelvault.admin.sidecars.runCurationDecodeCheck({ libraryIds }),
		onSuccess: async (operation) => {
			onQueued(operation);
			// The queued run is a new worker operation; its list must include it.
			await queryClient.invalidateQueries({ queryKey: adminKeys.workerOperations() });
		},
		onError: (error) => toastError(m.toast_admin_curation_run_failed(), error),
	});

	const operationQuery = useQuery({
		queryKey: adminKeys.workerOperation(operationId ?? "none"),
		queryFn: operationId
			? async () => {
					const operation = await reelvault.admin.workers.getOperation(operationId);
					// The run has written its findings: the list is refetched with them.
					if (TERMINAL_OPERATION_STATUSES.has(operation.status)) {
						await queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() });
					}

					return operation;
				}
			: skipToken,
		refetchInterval: pollWhile({
			isActive: (data) => !(data && TERMINAL_OPERATION_STATUSES.has(data.status)),
			activeMs: 3_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});
	const finished = operationQuery.data !== undefined && TERMINAL_OPERATION_STATUSES.has(operationQuery.data.status);

	return {
		auditMutation,
		decodeCheckMutation,
		isRunning: operationId !== null && !finished,
		progressPercent: operationQuery.data?.progressPercent ?? null,
	};
}
