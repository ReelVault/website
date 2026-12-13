import type { MediaMarker } from "@reelvault/sdk";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getReelVaultApiUrl } from "@/client/client";
import { MARKERS_PAGE_SIZE, useAdminMediaMarkers, useImportAdminMarkers } from "@/client/hooks/use-admin-markers";
import { useAdminStats } from "@/client/hooks/use-admin-stats";
import { useRealtimeEvent } from "@/client/hooks/use-realtime";
import { adminKeys } from "@/client/utils/query-keys";
import { AppErrorState } from "@/components/app-states";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { AdminPageHeader } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { MarkerFilterBar } from "./components/marker-filter-bar";
import { MarkerStats } from "./components/marker-stats";
import { isMediaMarkerType } from "./components/marker-types";
import { useMarkerOperations } from "./hooks/use-marker-operations";
import { MarkerListSection } from "./sections/marker-list-section";

const MARKER_SOURCES: ReadonlyArray<MediaMarker["source"]> = ["automatic", "manual", "plugin"];
const isMarkerSource = (value: string): value is MediaMarker["source"] => MARKER_SOURCES.some((source) => source === value);

export default function AdminMediaMarkersPage() {
	const queryClient = useQueryClient();
	const [page, setPage] = useState(1);

	const searchParams = useSearch({ from: "/admin/markers/" });
	const navigate = useNavigate({ from: "/admin/markers/" });
	// The search input is local state; the debounced copy writes ?q= (replace)
	// and feeds the query, so typing does not run a router transaction per
	// keystroke. External URL changes resync the input.
	const urlSearch = searchParams.q ?? "";
	const [search, setSearch] = useState(urlSearch);
	const lastWrittenSearch = useRef(urlSearch);
	// Bumped by the resync effect in the same batch as setSearch: the commit
	// carrying an external value primes the debounced copy with it, so the
	// results follow the URL immediately instead of trailing the debounce.
	const [resyncPrimeKey, setResyncPrimeKey] = useState(0);
	// Set by the resync effect and consumed by the write-back effect below
	// in the same commit: that commit still renders the pre-resync input,
	// so its write-back must stand down instead of reverting the URL.
	const resyncPending = useRef(false);

	useEffect(() => {
		if (urlSearch !== lastWrittenSearch.current) {
			lastWrittenSearch.current = urlSearch;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setSearch(urlSearch);
		}
	}, [urlSearch]);

	const typeFilter = searchParams.type ?? "all";
	const sourceFilter = searchParams.source ?? "all";
	const debouncedSearch = useDebounce({ value: search, delay: 300, primeKey: resyncPrimeKey });

	useEffect(() => {
		if (resyncPending.current) {
			resyncPending.current = false;

			return;
		}

		// Only a settled debounced value may write: while it still trails the
		// input, writing it would revert an external URL change.
		if (debouncedSearch !== search) return;

		const next = debouncedSearch || undefined;
		if (next !== (urlSearch || undefined)) {
			lastWrittenSearch.current = next ?? "";
			detach(navigate({ search: (prev) => ({ ...prev, q: next }), replace: true }));
		}
	}, [debouncedSearch, navigate, search, urlSearch]);

	// A new text query starts again at the first page of its results (local
	// state, so this stays free); the URL write follows on the debounced copy.
	const setSearchText = (value: string) => {
		setPage(1);
		setSearch(value);
	};
	const setTypeFilter = (value: string) => {
		setPage(1);
		detach(() => navigate({ search: (prev) => ({ ...prev, type: value !== "all" ? value : undefined }), replace: true }));
	};
	const setSourceFilter = (value: string) => {
		setPage(1);
		detach(() => navigate({ search: (prev) => ({ ...prev, source: value !== "all" ? value : undefined }), replace: true }));
	};

	// Real-time synchronization. The event is not in the SDK's RealtimeEventMap
	// yet and the server does not broadcast it (follow-up: SDK declares it,
	// markers service broadcasts once per import/set/delete to admins), so this
	// stays a known-dead listener until then — `useRealtimeEvent` carves the
	// name out explicitly instead of accepting any string here.
	useRealtimeEvent("media-markers:changed", () => {
		detach(() => queryClient.invalidateQueries({ queryKey: adminKeys.mediaMarkers() }));
	});

	const markersQuery = useAdminMediaMarkers({
		type: isMediaMarkerType(typeFilter) ? typeFilter : undefined,
		source: isMarkerSource(sourceFilter) ? sourceFilter : undefined,
		q: debouncedSearch.trim() || undefined,
		page,
		limit: MARKERS_PAGE_SIZE,
	});

	const importMutation = useImportAdminMarkers();

	const handleExport = () => {
		const params = new URLSearchParams();
		if (typeFilter !== "all") params.set("type", typeFilter);
		if (sourceFilter !== "all") params.set("source", sourceFilter);
		if (search.trim()) params.set("q", search.trim());
		const query = params.toString();
		window.open(`${getReelVaultApiUrl()}/v1/media-files/markers/export${query ? `?${query}` : ""}`, "_blank", "noopener,noreferrer");
	};

	const handleImportFile = (file: File) => {
		detach(async () => {
			const text = await file.text();
			try {
				await importMutation.mutateAsync(text);
			} catch {
				// Toast is handled by hook
			}
		});
	};

	const statsQuery = useAdminStats();
	const markers = markersQuery.data?.data ?? [];
	const totalPages = markersQuery.data?.totalPages ?? 1;

	const { handleDeleteMarker } = useMarkerOperations();

	// Creating and editing are full pages; the list keeps its filters in the address.
	const openCreate = () => detach(navigate({ to: "/admin/markers/new" }));
	const openEdit = (marker: MediaMarker) =>
		detach(navigate({ to: "/admin/markers/$id", params: { id: marker.id }, search: { file: marker.mediaFileId } }));

	const stats = {
		intros: statsQuery.data?.markers?.introsCount ?? 0,
		credits: statsQuery.data?.markers?.creditsCount ?? 0,
		highlights: statsQuery.data?.markers?.highlightsCount ?? 0,
		fromPlugins: statsQuery.data?.markers?.fromPluginsCount ?? 0,
	};

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_markers_heading()}
				actions={
					<Button onClick={openCreate}>
						<Plus />
						{m.admin_markers_add()}
					</Button>
				}
			/>

			<MarkerFilterBar
				search={search}
				onSearchChange={setSearchText}
				typeFilter={typeFilter}
				onTypeFilterChange={setTypeFilter}
				sourceFilter={sourceFilter}
				onSourceFilterChange={setSourceFilter}
				onExport={handleExport}
				onImportFile={handleImportFile}
			/>

			<MarkerStats stats={stats} />

			{markersQuery.isError && (
				<AppErrorState
					title={m.admin_markers_failed_to_fetch()}
					description={m.admin_markers_check_permissions()}
					error={markersQuery.error}
					onRetry={() => detach(() => markersQuery.refetch())}
				/>
			)}

			<MarkerListSection
				isLoading={markersQuery.isLoading}
				filteredMarkers={markers}
				search={search}
				typeFilter={typeFilter}
				sourceFilter={sourceFilter}
				onOpenEdit={openEdit}
				onDelete={(marker) => detach(() => handleDeleteMarker(marker))}
				onCopy={(value, label) => detach(() => copyToClipboard(value, label))}
			/>

			<SimplePagination currentPage={page} totalPages={totalPages} isLoading={markersQuery.isFetching} onPageChange={setPage} />
		</div>
	);
}
