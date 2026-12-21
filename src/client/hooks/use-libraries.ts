import type { CreateLibrary, LibraryType, UpdateLibrary } from "@reelvault/sdk";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { librariesQueryOptions, libraryDetailQueryOptions } from "../library-queries";
import { libraryListFields } from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { adminKeys, libraryKeys } from "../utils/query-keys";

export function useLibrariesQuery(type: LibraryType) {
	return useQuery(librariesQueryOptions(type));
}

/**
 * Every library once, keyed by id. Media-file rows carry only `libraryId`, so a
 * page that shows a file's library name or type resolves it from this catalog.
 */
export function useLibraryLookup(options?: { enabled?: boolean }) {
	const query = useQuery({
		queryKey: libraryKeys.catalog(),
		queryFn: () => fetchAllPages((page) => reelvault.libraries.list({ limit: 100, page, fields: libraryListFields })),
		enabled: options?.enabled ?? true,
		staleTime: 1000 * 60 * 10,
	});
	const byId = new Map((query.data?.data ?? []).map((library) => [library.id, library]));

	return {
		library: (id: string | null | undefined) => (id ? byId.get(id) : undefined),
		isLoading: query.isLoading,
	};
}

export function useLibraryData(id: string, libraryType: LibraryType) {
	const queryClient = useQueryClient();

	const allLibrariesQuery = useQuery(librariesQueryOptions(libraryType));
	const allLibraries = allLibrariesQuery.data?.data ?? [];

	const libraryQuery = useQuery({
		...libraryDetailQueryOptions(id),
		initialData: (): { id: string; name: string; type: LibraryType; imageId: string | null; icon: string | null } | undefined => {
			const cachedLibs = queryClient.getQueryData(librariesQueryOptions(libraryType).queryKey);
			const found = cachedLibs?.data.find((lib) => lib.id === id);

			return found ? { id: found.id, type: libraryType, name: found.name, imageId: found.imageId, icon: found.icon } : undefined;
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
		queryFn: async () => {
			// Paths and policy are opt-in fragments now; the admin list renders them, so they
			// are requested and paths normalized to an array once here instead of at every consumer.
			const res = await fetchAllPages((page) => reelvault.libraries.list({ include: ["paths", "configuration"], limit: 100, page }));
			return { ...res, data: res.data.map((library) => ({ ...library, paths: library.paths ?? [] })) };
		},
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
			// The library's curation findings went with it.
			queryClient.removeQueries({ queryKey: adminKeys.curationFindingsAll() });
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
		mutationFn: (libraryId: string) => reelvault.libraries.cancelScan(libraryId),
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
			const result = await reelvault.libraries.bulkScan();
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
		mutationFn: (data: CreateLibrary) => reelvault.libraries.create(data),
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
		mutationFn: ({ id, data }: { id: string; data: UpdateLibrary }) => reelvault.libraries.update(id, data),
		onSuccess: async () => {
			await Promise.all([invalidateLibraries(), refreshHealth()]);
			toast.success(m.toast_library_updated());
		},
		onError: (error) => {
			console.error("Failed to update library", error);
			toastError(m.toast_library_update_error(), error);
		},
	});
	/** The image and icon change the library rows shown in the navigation and admin list, not its scans or health. */
	const invalidateLibraryImages = async (libraryId: string) => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: libraryKeys.admin() }),
			queryClient.invalidateQueries({ queryKey: libraryKeys.list("movies") }),
			queryClient.invalidateQueries({ queryKey: libraryKeys.list("tv_shows") }),
			queryClient.invalidateQueries({ queryKey: libraryKeys.list("local_videos") }),
			queryClient.invalidateQueries({ queryKey: libraryKeys.detail(libraryId) }),
		]);
	};
	const uploadImageMutation = useMutation({
		mutationFn: ({ libraryId, file }: { libraryId: string; file: File }) => reelvault.libraries.uploadImage(libraryId, file),
		onSuccess: async (_, { libraryId }) => {
			await invalidateLibraryImages(libraryId);
			toast.success(m.toast_library_image_updated());
		},
		onError: (error) => {
			console.error("Failed to upload library image", error);
			toastError(m.toast_library_image_update_error(), error);
		},
	});
	const removeImageMutation = useMutation({
		mutationFn: (libraryId: string) => reelvault.libraries.deleteImage(libraryId),
		onSuccess: async (_, libraryId) => {
			await invalidateLibraryImages(libraryId);
			toast.success(m.toast_library_image_removed());
		},
		onError: (error) => {
			console.error("Failed to remove library image", error);
			toastError(m.toast_library_image_remove_error(), error);
		},
	});
	const uploadIconMutation = useMutation({
		mutationFn: ({ libraryId, file }: { libraryId: string; file: File }) => reelvault.libraries.uploadLibraryIcon(libraryId, file),
		onSuccess: async (_, { libraryId }) => {
			await invalidateLibraryImages(libraryId);
			toast.success(m.toast_library_icon_updated());
		},
		onError: (error) => {
			console.error("Failed to upload library icon", error);
			toastError(m.toast_library_icon_update_error(), error);
		},
	});
	const removeIconMutation = useMutation({
		mutationFn: (libraryId: string) => reelvault.libraries.deleteLibraryIcon(libraryId),
		onSuccess: async (_, libraryId) => {
			await invalidateLibraryImages(libraryId);
			toast.success(m.toast_library_icon_removed());
		},
		onError: (error) => {
			console.error("Failed to remove library icon", error);
			toastError(m.toast_library_icon_remove_error(), error);
		},
	});

	return {
		libraries: librariesQuery.data?.data ?? [],
		total: librariesQuery.data?.total ?? 0,
		hasData: librariesQuery.data !== undefined,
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
		uploadLibraryImage: uploadImageMutation.mutateAsync,
		isUploadingLibraryImage: uploadImageMutation.isPending,
		removeLibraryImage: removeImageMutation.mutateAsync,
		isRemovingLibraryImage: removeImageMutation.isPending,
		uploadLibraryIcon: uploadIconMutation.mutateAsync,
		isUploadingLibraryIcon: uploadIconMutation.isPending,
		removeLibraryIcon: removeIconMutation.mutateAsync,
		isRemovingLibraryIcon: removeIconMutation.isPending,
		// Every in-flight request, not only the latest call: two libraries scanned
		// back to back both keep their spinner until their own request settles.
		deletingIds: usePendingIds(LIBRARY_DELETE_KEY, libraryIdOf),
		scanningIds: usePendingIds(LIBRARY_SCAN_KEY, libraryIdOf),
		scanningPathIds: usePendingIds(LIBRARY_SCAN_PATH_KEY, pathIdOf),
	};
}

/** Each library's paths as they are now; refetched on demand by the *Validate paths* action. */
export function useLibraryHealth() {
	return useQuery({
		queryKey: libraryKeys.health(),
		queryFn: async () => {
			// The dedicated health read is gone: each library row carries its health fragment on request.
			const res = await fetchAllPages((page) => reelvault.libraries.list({ include: ["health"], limit: 100, page }));
			return { data: res.data.flatMap((library) => (library.health ? [library.health] : [])) };
		},
	});
}

export function useLibraryIgnoredAssets(libraryId: string, enabled: boolean) {
	return useQuery({
		queryKey: libraryKeys.ignoreAssets(libraryId),
		queryFn: () => reelvault.libraries.listIgnoredAssets(libraryId),
		enabled,
		staleTime: 60_000,
	});
}

/**
 * Queued and running library scans with their progress. Realtime scan events
 * drive the refresh; the interval is only a slow safety net after repeated
 * fetch failures, never a steady poll.
 */
export function useLibraryScanProgress() {
	return useQuery({
		queryKey: libraryKeys.scanProgress(),
		queryFn: async () => {
			// The dedicated scan-progress read is gone: `scan` is null unless a scan is queued or running.
			const res = await fetchAllPages((page) => reelvault.libraries.list({ include: ["scan"], limit: 100, page }));
			return { data: res.data.flatMap((library) => (library.scan ? [library.scan] : [])) };
		},
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 3) return false;
			if (query.state.fetchFailureCount >= 2) return 30_000;

			return false;
		},
	});
}
