import type { MetadataType, ScanFindingStatus } from "@reelvault/sdk";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { librariesQueryOptions, libraryDetailQueryOptions } from "../library-queries";
import { type LocalCreateLibrary, type LocalUpdateLibrary, localLibrariesApi } from "../local-libraries-api";
import { libraryKeys } from "../utils/query-keys";

export function useLibrariesQuery(type: "movies" | "tv_shows") {
	return useQuery(librariesQueryOptions(type));
}

export function useLibraryData(id: string, type: MetadataType) {
	const libraryType = type === "movie" ? "movies" : "tv_shows";
	const queryClient = useQueryClient();

	const allLibrariesQuery = useQuery(librariesQueryOptions(libraryType));
	const allLibraries = allLibrariesQuery.data?.data ?? [];

	const libraryQuery = useQuery({
		...libraryDetailQueryOptions(id),
		initialData: (): { id: string; name: string; type: "movies" | "tv_shows" } | undefined => {
			const cachedLibs = queryClient.getQueryData(librariesQueryOptions(libraryType).queryKey);
			const found = cachedLibs?.data.find((lib) => lib.id === id);

			return found ? { id: found.id, type: libraryType, name: found.name } : undefined;
		},
		initialDataUpdatedAt: () => queryClient.getQueryState(librariesQueryOptions(libraryType).queryKey)?.dataUpdatedAt,
	});

	// TanStack types the query data as always present because initialData is set,
	// but the initialData callback can legitimately return undefined before the
	// cache is warm — read it through an honestly-typed accessor so the fallback
	// below keeps working.
	const getCachedLibrary = (): (typeof allLibraries)[number] | undefined => libraryQuery.data;
	const currentLibrary = getCachedLibrary() ?? allLibraries.find((l) => l.id === id);

	// Reads through a boolean-annotated accessor: TanStack types isLoading for an
	// initialData-backed query as literal false, but at runtime the initial data
	// can be absent (callback returned undefined) and loading is real.
	const loadingFlags: boolean[] = [libraryQuery.isLoading, allLibrariesQuery.isLoading];
	const getIsLoading = (): boolean => !currentLibrary && loadingFlags.some((flag) => flag);

	return {
		library: currentLibrary,
		allLibraries,
		isLoading: getIsLoading(),
		error: libraryQuery.error ?? allLibrariesQuery.error,
		refetch: () => Promise.all([libraryQuery.refetch(), allLibrariesQuery.refetch()]),
	};
}

const LIBRARY_DELETE_KEY = ["libraries", "delete"] as const;
const LIBRARY_SCAN_KEY = ["libraries", "scan"] as const;
const LIBRARY_SCAN_PATH_KEY = ["libraries", "scan-path"] as const;

/** Ids of every pending mutation under `mutationKey`, read from its variables. */
function usePendingIds(mutationKey: readonly string[], toId: (variables: unknown) => string | undefined): Set<string> {
	const ids = useMutationState({
		filters: { mutationKey: [...mutationKey], status: "pending" },
		select: (mutation) => toId(mutation.state.variables),
	});

	return new Set(ids.filter((id) => id !== undefined));
}

const libraryIdOf = (variables: unknown) => (typeof variables === "string" ? variables : undefined);
const pathIdOf = (variables: unknown) =>
	typeof variables === "object" && variables !== null && "pathId" in variables && typeof variables.pathId === "string"
		? variables.pathId
		: undefined;

export function useAdminLibraries() {
	const queryClient = useQueryClient();
	const librariesQuery = useQuery({
		queryKey: libraryKeys.admin(),
		queryFn: () => localLibrariesApi.getAll(),
	});

	const invalidateLibraries = () => queryClient.invalidateQueries({ queryKey: libraryKeys.all });
	// Path health comes from getHealth(), not from the library list: refresh it whenever
	// a mutation can change what is on disk, so the UI never shows a stale path state.
	const refreshHealth = () => queryClient.invalidateQueries({ queryKey: libraryKeys.health() });
	const deleteMutation = useMutation({
		mutationKey: LIBRARY_DELETE_KEY,
		mutationFn: (id: string) => reelvault.libraries.delete(id),
		onSuccess: async (_, id) => {
			queryClient.removeQueries({ queryKey: libraryKeys.detail(id) });
			queryClient.removeQueries({ queryKey: libraryKeys.ignoreAssets(id) });
			queryClient.removeQueries({ queryKey: libraryKeys.scanFindings(id) });
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			toast.success(m.toast_library_deleted());
		},
		onError: (error) => {
			console.error("Failed to delete library", error);
			toastError(m.toast_library_delete_error(), error);
		},
	});
	const scanMutation = useMutation({
		mutationKey: LIBRARY_SCAN_KEY,
		mutationFn: (id: string) => reelvault.libraries.scan(id),
		onSuccess: async () => {
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			toast.success(m.toast_library_scan_started());
		},
		onError: (error) => {
			console.error("Failed to scan library", error);
			toastError(m.toast_scan_start_error(), error);
		},
	});
	const cancelScansMutation = useMutation({
		mutationFn: (libraryId: string) => reelvault.libraries.cancelScans(libraryId),
		onSuccess: async ({ cancelled }) => {
			await invalidateLibraries();
			if (cancelled > 0) toast.success(m.admin_libraries_cancel_scans_done({ count: cancelled }));
			else toast.info(m.admin_libraries_cancel_scans_none());
		},
		onError: (error) => {
			toastError(m.admin_libraries_cancel_scans_failed(), error);
		},
	});
	const scanAllMutation = useMutation({
		mutationFn: async () => {
			// One request covers every library: the server queues them in order.
			// A rate limit therefore applies to the whole batch, not to each library.
			const result = await reelvault.libraries.scanAll();
			const queued = result.queued.length;

			// The cached list, when there is one, says how many libraries should have been queued.
			return { queued, total: librariesQuery.data?.data.length ?? queued };
		},
		onSuccess: async ({ queued, total }) => {
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			if (queued === 0) return;

			if (queued === total) {
				toast.success(m.toast_all_libraries_scan_started());
			} else {
				toast.warning(`${m.toast_all_libraries_scan_started()} (${queued}/${total})`);
			}
		},
		onError: (error) => {
			console.error("Failed to scan all libraries", error);
			toastError(m.toast_scan_start_error(), error);
		},
	});
	const scanPathMutation = useMutation({
		mutationKey: LIBRARY_SCAN_PATH_KEY,
		mutationFn: ({ libraryId, pathId }: { libraryId: string; pathId: string }) => reelvault.libraries.scanPath(libraryId, pathId),
		onSuccess: async () => {
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			toast.success(m.toast_path_scan_started());
		},
		onError: (error) => {
			console.error("Failed to scan library path", error);
			toastError(m.toast_path_scan_start_error(), error);
		},
	});
	const createMutation = useMutation({
		mutationFn: (data: LocalCreateLibrary) => localLibrariesApi.create(data),
		onSuccess: async () => {
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			toast.success(m.toast_library_created());
		},
		onError: (error) => {
			console.error("Failed to create library", error);
			toastError(m.toast_library_create_error(), error);
		},
	});
	const updateMutation = useMutation({
		mutationFn: ({ id, data }: { id: string; data: LocalUpdateLibrary }) => localLibrariesApi.update(id, data),
		onSuccess: async () => {
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			toast.success(m.toast_library_updated());
		},
		onError: (error) => {
			console.error("Failed to update library", error);
			toastError(m.toast_library_update_error(), error);
		},
	});

	return {
		libraries: librariesQuery.data?.data ?? [],
		total: librariesQuery.data?.total ?? 0,
		isLoading: librariesQuery.isLoading,
		error: librariesQuery.error,
		refetch: librariesQuery.refetch,
		deleteLibrary: deleteMutation.mutateAsync,
		isDeleting: deleteMutation.isPending,
		scanLibrary: scanMutation.mutateAsync,
		isScanning: scanMutation.isPending,
		scanAllLibraries: scanAllMutation.mutateAsync,
		cancelLibraryScans: cancelScansMutation.mutateAsync,
		isScanningAll: scanAllMutation.isPending,
		scanLibraryPath: scanPathMutation.mutateAsync,
		isScanningPath: scanPathMutation.isPending,
		createLibrary: createMutation.mutateAsync,
		isCreating: createMutation.isPending,
		updateLibrary: updateMutation.mutateAsync,
		isUpdating: updateMutation.isPending,
		// Every in-flight request, not only the latest call: two libraries scanned
		// back to back both keep their spinner until their own request settles.
		deletingIds: usePendingIds(LIBRARY_DELETE_KEY, libraryIdOf),
		scanningIds: usePendingIds(LIBRARY_SCAN_KEY, libraryIdOf),
		scanningPathIds: usePendingIds(LIBRARY_SCAN_PATH_KEY, pathIdOf),
	};
}

export function useCheckLibraryErrors() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (libraryPaths: string[]) => reelvault.libraries.checkErrors(libraryPaths),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: libraryKeys.admin() });
			toast.success(m.toast_library_error_check_scheduled());
		},
		onError: (error) => {
			toastError(m.toast_library_error_check_failed(), error);
		},
	});
}

/** Each library's paths as they are now; refetched on demand by the *Validate paths* action. */
export function useLibraryHealth() {
	return useQuery({
		queryKey: libraryKeys.health(),
		queryFn: () => reelvault.libraries.getHealth(),
	});
}

/** Status of a queued error check. Polls while the check runs and keeps its result once it has completed. */
export function useLibraryErrorsCheckStatus(operationId: string | null) {
	return useQuery({
		queryKey: libraryKeys.errorsCheck(operationId ?? ""),
		queryFn: async () => {
			if (!operationId) return null;

			return await reelvault.libraries.getErrorsCheckStatus(operationId);
		},
		enabled: Boolean(operationId),
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 3) return false;

			const status = query.state.data?.status;

			return status === "completed" || status === "failed" || status === "cancelled" ? false : 2000;
		},
	});
}

export function useLibraryIgnoredAssets(libraryId: string, enabled: boolean) {
	return useQuery({
		queryKey: libraryKeys.ignoreAssets(libraryId),
		queryFn: () => reelvault.libraries.getIgnoredAssets(libraryId),
		enabled,
		staleTime: 60_000,
	});
}

/** How often the scan progress refreshes while a scan is queued or running. */
const SCAN_PROGRESS_POLL_MS = 2_000;

/**
 * Queued and running library scans with their progress. Polls only while a scan is active, so an
 * idle library page makes no request after the first one.
 */
export function useLibraryScanProgress() {
	return useQuery({
		queryKey: libraryKeys.scanProgress(),
		queryFn: () => reelvault.libraries.getScanProgress(),
		refetchInterval: (query) => (query.state.fetchFailureCount < 3 && query.state.data?.data.length ? SCAN_PROGRESS_POLL_MS : false),
	});
}

export function useLibraryScanFindings(libraryId: string, status: ScanFindingStatus, enabled: boolean) {
	return useQuery({
		queryKey: libraryKeys.scanFindingsByStatus(libraryId, status),
		queryFn: () => reelvault.libraries.getScanFindings(libraryId, status),
		enabled,
		staleTime: 60_000,
	});
}

/** Ignores or restores one finding; every status list and both counts refresh with it. */
export function useSetScanFindingIgnored(libraryId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ filePath, ignored }: { filePath: string; ignored: boolean }) =>
			reelvault.libraries.setScanFindingIgnored(libraryId, { filePath, ignored }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: libraryKeys.scanFindings(libraryId) });
		},
		onError: (error) => {
			toastError(m.toast_scan_finding_update_error(), error);
		},
	});
}

/** Provider matches for a finding's parsed title. Mount it only when the admin asks, so the search runs on request. */
export function useScanFindingCandidates(libraryId: string, filePath: string) {
	return useQuery({
		queryKey: libraryKeys.scanFindingCandidates(libraryId, filePath),
		queryFn: () => reelvault.libraries.getScanFindingCandidates(libraryId, filePath),
		staleTime: 60_000,
	});
}
