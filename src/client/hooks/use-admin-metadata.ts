import { ReelVaultError } from "@reelvault/sdk/client";
import { keepPreviousData, skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { startTransition, useEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminMetadataListFields, metadataCardQuery } from "../utils/fields";
import { pollWhile } from "../utils/poll-while";
import { purgeMetadataCaches } from "../utils/purge-metadata-caches";
import { adminKeys, metadataKeys } from "../utils/query-keys";
import { TERMINAL_OPERATION_STATUSES } from "../utils/worker-status";
import { pollOperationUntilTerminal, refreshMetadataEntity, refreshMetadataImagesEntity } from "./metadata-entity-refresh";
import { invalidateWorkerQueries } from "./use-admin-jobs";
import { useBulkDelete, useBulkRefresh } from "./use-bulk-refresh";

export type AdminMetadataTypeFilter = "movie" | "tv_show";

/** Sort choices of the admin catalog: each maps to a server `sortBy` + direction. */
export const ADMIN_METADATA_SORTS = {
	recent: { sortBy: "createdAt", sortOrder: "desc" },
	title: { sortBy: "title", sortOrder: "asc" },
	year: { sortBy: "releaseDate", sortOrder: "desc" },
	worstMatch: { sortBy: "matchScore", sortOrder: "asc" },
} as const;

export type AdminMetadataSort = keyof typeof ADMIN_METADATA_SORTS;

/** Browse filters of the admin catalog — each one is sent only when set. */
export interface AdminMetadataBrowseFilters {
	yearFrom?: number | undefined;
	yearTo?: number | undefined;
	minMatchScore?: number | undefined;
	startsWith?: string | undefined;
	status?: string | undefined;
}

export const adminMetadataQueryOptions = ({
	page,
	pageSize,
	search,
	hasMediaFiles,
	lowConfidence,
	missingTranslation,
	type,
	sort,
	yearFrom,
	yearTo,
	minMatchScore,
	startsWith,
	status,
}: {
	page: number;
	pageSize: number;
	search: string;
	hasMediaFiles?: boolean;
	lowConfidence?: boolean;
	missingTranslation?: boolean;
	type?: AdminMetadataTypeFilter | undefined;
	sort?: AdminMetadataSort | undefined;
} & AdminMetadataBrowseFilters) => ({
	queryKey: metadataKeys.admin(page, pageSize, search, hasMediaFiles, lowConfidence, missingTranslation, type, sort, {
		yearFrom,
		yearTo,
		minMatchScore,
		startsWith,
		status,
	}),
	placeholderData: keepPreviousData,
	queryFn: () =>
		reelvault.metadata.list({
			fields: adminMetadataListFields,
			// The admin card draws the poster; genres and state are not part of its row.
			include: ["images", "rating"],
			imageTypes: metadataCardQuery.imageTypes,
			page,
			limit: pageSize,
			title: search || undefined,
			hasMediaFiles,
			lowConfidence: lowConfidence ? true : undefined,
			missingTranslation: missingTranslation ? true : undefined,
			type,
			yearFrom,
			yearTo,
			minMatchScore,
			startsWith,
			status,
			...(sort ? ADMIN_METADATA_SORTS[sort] : {}),
		}),
	staleTime: 120_000,
});

/** Distinct catalog statuses, for the status filter. */
export function useMetadataStatuses() {
	return useQuery({
		queryKey: metadataKeys.statuses(),
		queryFn: () => reelvault.catalog.getFilterOptions(),
		select: (options) => options.statuses?.map((status) => status.value) ?? [],
		staleTime: 300_000,
	});
}

/** The per-title refresh route's budget is spent: queued titles stay queued, the rest wait for the next window. */
function isRateLimitError(error: unknown): boolean {
	return error instanceof ReelVaultError && error.status === 429;
}

/**
 * Queues a full refresh (`scope: "all"`) per title, one after another. The 1.7
 * contract has no bulk or refresh-all route (the SDK's compat trio is gone), so
 * this fans out over the per-title refresh the SDK documents for a batch; the
 * server dedupes each title onto its active refresh. A title that cannot be
 * queued counts as failed and the sweep continues — except the first 429,
 * which stops the sweep: the title it refused and every title not yet
 * attempted are reported separately as `rateLimited`, never as failed.
 * Sequential on purpose: the per-title route carries a small per-user request
 * budget, so firing the whole sweep at once would only earn failures (the
 * bulk-artwork queue below paces the same way).
 */
async function queueMetadataRefreshes(metadataIds: readonly string[]): Promise<{ queued: number; failed: number; rateLimited: number }> {
	let queued = 0;
	let failed = 0;

	for (const [index, id] of metadataIds.entries()) {
		try {
			await reelvault.metadata.refresh(id, { scope: "all" });
			queued += 1;
		} catch (error) {
			if (isRateLimitError(error)) {
				return { queued, failed, rateLimited: metadataIds.length - index };
			}

			failed += 1;
		}
	}

	return { queued, failed, rateLimited: 0 };
}

/**
 * Reads one page of catalog ids for the refresh-all sweep. A failed read with
 * nothing queued yet rethrows (the mutation error path reports it); a failed
 * read after some titles queued returns null so the sweep stops and reports
 * the partial counts instead of losing them with a rejected mutation.
 */
async function readCatalogIdPage(page: number, hasQueuedTitles: boolean) {
	try {
		return await reelvault.metadata.list({ fields: "id", limit: 500, page });
	} catch (error) {
		if (!hasQueuedTitles) throw error;

		return null;
	}
}

export function useAdminMetadata(
	currentPage: number,
	pageSize: number,
	debouncedSearch: string,
	hasMediaFiles?: boolean,
	lowConfidence?: boolean,
	missingTranslation?: boolean,
	view: { type?: AdminMetadataTypeFilter | undefined; sort?: AdminMetadataSort | undefined } & AdminMetadataBrowseFilters = {},
) {
	const queryClient = useQueryClient();
	const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
	const [orphanPurgeOperationId, setOrphanPurgeOperationId] = useState<string | undefined>();
	const handledOrphanPurgeRef = useRef<string | null>(null);
	const query = useQuery(
		adminMetadataQueryOptions({
			page: currentPage,
			pageSize,
			search: debouncedSearch,
			hasMediaFiles,
			lowConfidence,
			missingTranslation,
			...view,
		}),
	);
	const deleteMutation = useMutation({
		mutationFn: async ({ id }: { id: string; title: string }) => {
			setDeletingIds((previous) => new Set(previous).add(id));
			await reelvault.metadata.delete(id);
		},
		onSuccess: async (_, variables) => {
			toast.success(m.hooks_metadata_deleted_named({ title: variables.title }));
			purgeMetadataCaches(queryClient, variables.id);
			await queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() });
		},
		onError: (error, variables) => {
			console.error("Failed to delete metadata", error);
			toastError(m.hooks_metadata_delete_error_named({ title: variables.title }), error);
		},
		onSettled: (_, __, variables) => {
			setDeletingIds((previous) => {
				const next = new Set(previous);
				next.delete(variables.id);

				return next;
			});
		},
	});

	const deleteOrphansMutation = useMutation({
		mutationFn: async () => await reelvault.admin.sidecars.deleteOrphanMetadata(),
		onSuccess: async (result) => {
			setOrphanPurgeOperationId(result.operationId);
			toast.info(m.common_queued_ellipsis());
			// The sweep itself runs as an operation; the catalog refreshes again
			// when it settles (effect below).
			await queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() });
		},
		onError: (error) => {
			console.error("Failed to delete orphan metadata", error);
			toastError(m.toast_metadata_orphan_delete_error(), error);
		},
	});

	// The queued sweep keeps the action pending until its operation settles; the
	// generic admin operations surface already shows its progress and cancel action.
	const orphanPurgeQuery = useQuery({
		queryKey: adminKeys.workerOperation(orphanPurgeOperationId ?? "none"),
		enabled: orphanPurgeOperationId !== undefined,
		queryFn: orphanPurgeOperationId ? () => reelvault.admin.workers.getOperation(orphanPurgeOperationId) : skipToken,
		staleTime: 15_000,
		refetchInterval: pollWhile({
			isActive: (data) => Boolean(data?.status && !TERMINAL_OPERATION_STATUSES.has(data.status)),
			activeMs: 2_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});

	useEffect(() => {
		const operationId = orphanPurgeOperationId;
		const operation = orphanPurgeQuery.data;
		if (!(operationId && operation) || handledOrphanPurgeRef.current === operationId) return;
		if (!TERMINAL_OPERATION_STATUSES.has(operation.status)) return;

		handledOrphanPurgeRef.current = operationId;
		startTransition(async () => {
			if (operation.status === "completed") {
				await queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() });
				toast.success(m.common_done());
			} else {
				toast.error(operation.status === "cancelled" ? m.common_cancelled() : m.toast_metadata_orphan_delete_error());
			}

			await invalidateWorkerQueries(queryClient, operationId);
		});
	}, [orphanPurgeOperationId, orphanPurgeQuery.data, queryClient]);

	const refreshAllMetadataMutation = useMutation({
		mutationFn: async () => {
			// No refresh-all route in 1.7: page the catalog ids (500 at a time) and
			// queue each title as its page arrives instead of holding every id first.
			let queued = 0;
			let failed = 0;
			let rateLimited = 0;
			let incomplete = false;
			let page = 1;
			let totalPages = 1;
			while (page <= totalPages) {
				const response = await readCatalogIdPage(page, queued > 0 || failed > 0);
				if (!response) {
					incomplete = true;
					break;
				}
				totalPages = response.totalPages;
				const outcome = await queueMetadataRefreshes(response.data.map((item) => item.id));
				queued += outcome.queued;
				failed += outcome.failed;
				if (outcome.rateLimited > 0) {
					rateLimited = outcome.rateLimited;
					break;
				}

				page += 1;
			}

			return { queued, failed, rateLimited, incomplete };
		},
		onSuccess: async ({ queued, failed, rateLimited, incomplete }) => {
			if (rateLimited > 0) {
				toast.error(m.admin_bulk_metadata_rate_limited({ queued, failed }));
			} else if (incomplete) {
				toast.error(m.admin_bulk_metadata_incomplete({ queued, failed }));
			} else if (failed > 0) {
				toast.error(m.admin_bulk_metadata_queued_partial({ queued, failed }));
			} else if (queued > 0) {
				toast.success(m.toast_artwork_job_scheduled());
			} else {
				toast.info(m.admin_bulk_metadata_no_titles());
			}

			if (queued === 0) return;
			// Refresh-all rewrites every title by definition, so the domain-wide
			// invalidation is the correct scope here (unlike per-title refreshes).
			await queryClient.invalidateQueries({ queryKey: metadataKeys.all });
		},
		onError: (error) => {
			console.error("Failed to queue metadata refresh", error);
			toastError(m.toast_artwork_schedule_error(), error);
		},
	});

	// Refreshes every title matching the missing-translation filter — the admin
	// repairs exactly the flagged subset instead of sweeping the whole catalog.
	// The list endpoint caps at 500/page (the server pagination max), so fetching
	// the 1000-id batch takes at most 2 list requests; anything past the batch cap
	// stays flagged and a later run picks it up. The titles are then queued one
	// by one (see `queueMetadataRefreshes`).
	const refreshMissingTranslationsMutation = useMutation({
		mutationFn: async () => {
			const MAX_IDS = 1000;
			const PAGE_SIZE = 500;
			const first = await reelvault.metadata.list({ fields: "id", missingTranslation: true, limit: PAGE_SIZE, page: 1 });
			const ids = first.data.map((item) => item.id);
			const pagesToFetch = Math.min(first.totalPages, Math.ceil(MAX_IDS / PAGE_SIZE));
			if (pagesToFetch > 1) {
				// Fetch the remaining pages in parallel instead of round-tripping serially.
				const rest = await Promise.all(
					Array.from({ length: pagesToFetch - 1 }, (_, index) =>
						reelvault.metadata.list({ fields: "id", missingTranslation: true, limit: PAGE_SIZE, page: index + 2 }),
					),
				);
				for (const response of rest) ids.push(...response.data.map((item) => item.id));
			}

			if (ids.length === 0) {
				return { queued: 0, failed: 0, rateLimited: 0 };
			}

			return await queueMetadataRefreshes(ids.slice(0, MAX_IDS));
		},
		onSuccess: async ({ queued, failed, rateLimited }) => {
			if (rateLimited > 0) {
				toast.error(m.admin_bulk_metadata_rate_limited({ queued, failed }));
			} else if (queued === 0 && failed === 0) {
				toast.success(m.hooks_metadata_no_missing_translations());
			} else if (failed > 0) {
				toast.error(m.admin_bulk_metadata_queued_partial({ queued, failed }));
			} else {
				toast.success(m.toast_metadata_refresh_scheduled());
			}

			if (queued > 0) {
				await queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() });
			}
		},
		onError: (error) => {
			console.error("Failed to queue missing-translation refresh", error);
			toastError(m.toast_metadata_refresh_schedule_failed(), error);
		},
	});

	return {
		data: query.data ?? { data: [], total: 0, page: currentPage, limit: pageSize, totalPages: 0 },
		hasData: query.data !== undefined,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isPlaceholderData: query.isPlaceholderData,
		error: query.error,
		refetch: query.refetch,
		deletingIds,
		deleteMetadata: deleteMutation.mutateAsync,
		deleteOrphans: deleteOrphansMutation.mutateAsync,
		isDeletingOrphans:
			deleteOrphansMutation.isPending ||
			(orphanPurgeOperationId !== undefined && !(orphanPurgeQuery.data && TERMINAL_OPERATION_STATUSES.has(orphanPurgeQuery.data.status))),
		orphanPurgeOperation: orphanPurgeQuery.data,
		refreshAllMetadata: refreshAllMetadataMutation.mutateAsync,
		isRefreshingAll: refreshAllMetadataMutation.isPending,
		refreshMissingTranslations: refreshMissingTranslationsMutation.mutateAsync,
		isRefreshingMissingTranslations: refreshMissingTranslationsMutation.isPending,
	};
}

export function useRefreshMetadata() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (metadataId: string) => refreshMetadataEntity(queryClient, metadataId),
	});
}

/** Deletes the selected titles in requests of at most 50 (see `useBulkDelete`). */
export function useBulkDeleteMetadata() {
	return useBulkDelete({
		send: (metadataIds, force) => reelvault.metadata.bulkDelete(metadataIds, { force }),
		// Deleted titles live on in every metadata cache (details, rails, grids), not only the admin list.
		invalidationKeys: [metadataKeys.all],
		successMessage: (count) => m.admin_bulk_metadata_deleted({ count }),
	});
}

/**
 * Force-refreshes the artwork of the selected titles in requests of at most 50 (see `useBulkRefresh`).
 * Leaving the page cancels the wait: the poll checks the flag every round and
 * interrupts the sleep between rounds, so no status barrage outlives the view.
 */
export function useBulkRefreshMetadataImages() {
	const cancelledRef = useRef(false);

	useEffect(() => {
		cancelledRef.current = false;

		return () => {
			cancelledRef.current = true;
		};
	}, []);

	return useBulkRefresh({
		send: async (metadataIds) => {
			const results: Array<{ id: string; status: "ok" | "error" }> = [];
			const queued: Array<{ id: string; operationId: string }> = [];

			// Leaving the page abandons the rest of the chunk: the flag is
			// checked before every queue request, and titles never queued (or
			// whose wait was cancelled) are dropped from the outcome instead
			// of counted as failures — their operations may still complete.
			for (const id of metadataIds) {
				if (cancelledRef.current) break;
				try {
					const { operationId } = await reelvault.metadata.refresh(id, { scope: "images" });
					queued.push({ id, operationId });
				} catch {
					results.push({ id, status: "error" });
				}
			}

			if (!cancelledRef.current) {
				// A 202 only queues the refresh: a title counts as refreshed once
				// its operation actually completes, so the outcome never claims
				// artwork that may still fail in the background. A status read
				// that keeps failing ends that title as failed (fail-fast inside
				// the poll) instead of pending for the whole budget. A cancelled
				// wait settles as neither: the title is left out of the outcome.
				const settled = await Promise.all(
					queued.map(async ({ id, operationId }) => {
						const result = await pollOperationUntilTerminal(operationId, { isCancelled: () => cancelledRef.current });
						if (result.outcome === "cancelled") return null;

						return { id, status: result.outcome === "terminal" && result.status === "completed" ? ("ok" as const) : ("error" as const) };
					}),
				);
				for (const entry of settled) {
					if (entry) results.push(entry);
				}
			}

			// A run abandoned by leaving the page drops everything it gathered,
			// including queue failures from before the exit: reporting partial
			// counts on the next page would describe an action the user left.
			if (cancelledRef.current) return { dryRun: false, summary: { ok: 0, failed: 0, skipped: 0 }, results: [] };

			const ok = results.filter((result) => result.status === "ok").length;

			return { dryRun: false, summary: { ok, failed: results.length - ok, skipped: 0 }, results };
		},
		invalidationKeys: [metadataKeys.adminAll()],
		successMessage: (count) => m.admin_bulk_metadata_artwork_refreshed({ count }),
		isCancelled: () => cancelledRef.current,
	});
}

export function useRefreshMetadataImages() {
	const queryClient = useQueryClient();
	const cancelledRef = useRef(false);

	useEffect(() => {
		cancelledRef.current = false;

		return () => {
			cancelledRef.current = true;
		};
	}, []);

	return useMutation({
		mutationFn: (metadataId: string) => refreshMetadataImagesEntity(queryClient, metadataId, { isCancelled: () => cancelledRef.current }),
	});
}
