import { useNavigate, useSearch } from "@tanstack/react-router";
import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
	useAdminMediaFiles,
	useAdminRefreshAllMediaFiles,
	useBulkDeleteMediaFiles,
	useBulkRefreshMediaFiles,
} from "@/client/hooks/use-admin-media";
import { useAdminStats } from "@/client/hooks/use-admin-stats";
import { useDeleteTrickplayMany } from "@/client/hooks/use-admin-trickplay";
import { useBulkRefreshEpisodes } from "@/client/hooks/use-episodes";
import { useViewer } from "@/client/hooks/use-viewer";
import { AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { SimplePagination } from "@/components/simple-pagination";
import { StreamBlockDialog } from "@/components/stream-block-dialog";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection, AdminSelectAll, AdminSelectionBar } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { MediaList } from "./components/media-list";
import { MediaSearchSortBar } from "./components/media-search-sort-bar";
import { adminMediaFilesParamsFromSearch, isSortOptionValue } from "./components/media-search-sort-bar.utils";
import { MediaStats } from "./components/media-stats";
import { TrickplayDeleteDescription } from "./components/trickplay-delete-description";

type MediaFile = ReturnType<typeof useAdminMediaFiles>["mediaFiles"][number];
type Selection = ReadonlyMap<string, string | null>;

function toggleOne(current: Selection, id: string, episodeId: string | null): Selection {
	const next = new Map(current);
	if (next.has(id)) next.delete(id);
	else next.set(id, episodeId);

	return next;
}

function togglePage(current: Selection, mediaFiles: MediaFile[], allSelected: boolean): Selection {
	const next = new Map(current);
	for (const file of mediaFiles) {
		if (allSelected) next.delete(file.id);
		else next.set(file.id, file.episodeId ?? null);
	}

	return next;
}

function MediaSelectionBarView({
	selection,
	selectedEpisodeIds,
	pending,
	onClear,
	onRefreshFiles,
	onRefreshEpisodes,
	onRemovePreviews,
	onDelete,
}: {
	selection: Selection;
	selectedEpisodeIds: string[];
	pending: { refreshFiles: boolean; refreshEpisodes: boolean; removePreviews: boolean; deleteFiles: boolean };
	onClear: () => void;
	onRefreshFiles: () => void;
	onRefreshEpisodes: () => void;
	onRemovePreviews: () => void;
	onDelete: () => void;
}) {
	const selectedIds = [...selection.keys()];

	return (
		<AdminSelectionBar
			countLabel={m.admin_media_selected_count({ count: selection.size })}
			clearLabel={m.admin_media_clear_selection()}
			onClear={onClear}
		>
			<Button size="sm" variant="outline" disabled={pending.refreshFiles} onClick={onRefreshFiles}>
				{m.admin_media_refresh_selected()}
			</Button>
			<Button size="sm" variant="outline" disabled={selectedEpisodeIds.length === 0 || pending.refreshEpisodes} onClick={onRefreshEpisodes}>
				{m.admin_media_refresh_selected_episodes({ count: selectedEpisodeIds.length })}
			</Button>
			<ConfirmAction
				trigger={
					<Button size="sm" variant="outline" disabled={pending.removePreviews}>
						{m.admin_media_remove_previews_selected()}
					</Button>
				}
				title={m.admin_media_remove_previews_confirm_title({ count: selection.size })}
				description={<TrickplayDeleteDescription mediaFileIds={selectedIds} />}
				confirmLabel={m.admin_media_remove_previews_selected()}
				onConfirm={onRemovePreviews}
			/>
			<ConfirmAction
				trigger={
					<Button size="sm" variant="destructive-outline" disabled={pending.deleteFiles}>
						{m.admin_media_delete_selected()}
					</Button>
				}
				title={m.admin_media_delete_selected_title({ count: selection.size })}
				description={m.admin_media_delete_selected_description()}
				confirmLabel={m.admin_media_delete_selected()}
				onConfirm={onDelete}
			/>
		</AdminSelectionBar>
	);
}

export default function AdminMediaFilesPage() {
	const search = useSearch({ from: "/admin/media/" });
	const navigate = useNavigate({ from: "/admin/media/" });
	// The search input is local state; the debounced copy writes ?q= (replace)
	// and feeds the query, so typing does not run a router transaction per
	// keystroke. Back/refresh restore from the URL; external changes resync.
	const urlQuery = search.q ?? "";
	const [searchQuery, setSearchQuery] = useState(urlQuery);
	const lastWrittenQuery = useRef(urlQuery);
	// Bumped by the resync effect in the same batch as setSearchQuery: the
	// commit carrying an external value primes the debounced copy with it,
	// so the results follow the URL immediately instead of trailing the
	// debounce.
	const [resyncPrimeKey, setResyncPrimeKey] = useState(0);
	// Set by the resync effect and consumed by the write-back effect below
	// in the same commit: that commit still renders the pre-resync input,
	// so its write-back must stand down instead of reverting the URL.
	const resyncPending = useRef(false);

	// Bulk selection spans the pages shown while it lasts; the toolbar says how many files it holds. Each selected
	// file keeps its episode id, so the episodes of the selection can be refreshed even from another page.
	// A search, sort or library change starts a new result set and clears the picks, so a bulk action
	// never touches files the current view no longer shows.
	const [selection, setSelection] = useState<Selection>(() => new Map());
	const selectedIds: ReadonlySet<string> = new Set(selection.keys());
	const clearSelection = () => setSelection(new Map());

	useEffect(() => {
		if (urlQuery !== lastWrittenQuery.current) {
			lastWrittenQuery.current = urlQuery;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setSearchQuery(urlQuery);
			// An external ?q= change (back/forward, a pasted link) is a new
			// result set too, so the picks from the previous query go with it.
			setSelection(new Map());
		}
	}, [urlQuery]);

	const debouncedSearch = useDebounce({ value: searchQuery, delay: 500, primeKey: resyncPrimeKey });

	useEffect(() => {
		if (resyncPending.current) {
			resyncPending.current = false;

			return;
		}

		// Only a settled debounced value may write: while it still trails the
		// input, writing it would revert an external URL change.
		if (debouncedSearch !== searchQuery) return;

		const next = debouncedSearch || undefined;
		if (next !== (urlQuery || undefined)) {
			lastWrittenQuery.current = next ?? "";
			detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true }));
		}
	}, [debouncedSearch, navigate, searchQuery, urlQuery]);
	// The builder the route loader prefetches with: same validated search, same params.
	const { sortOption, page: currentPage, sortBy, sortOrder } = adminMediaFilesParamsFromSearch(search);
	// An external change of the sort or library filter (a pasted link,
	// back/forward) starts a new result set just like the handlers below, so
	// the picks are dropped when it moves. Page changes keep them; q has its
	// own resync above.
	const selectionViewKey = `${search.libraryId ?? ""}|${search.sort ?? ""}`;
	const previousSelectionViewKey = useRef(selectionViewKey);

	useEffect(() => {
		if (previousSelectionViewKey.current !== selectionViewKey) {
			previousSelectionViewKey.current = selectionViewKey;
			setSelection(new Map());
		}
	}, [selectionViewKey]);
	const { hasPermission } = useViewer();
	const canManageMedia = hasPermission("media.manage");

	const deleteTrickplayMany = useDeleteTrickplayMany();
	const bulkRefreshFiles = useBulkRefreshMediaFiles();
	const bulkDeleteFiles = useBulkDeleteMediaFiles();
	const bulkRefreshEpisodes = useBulkRefreshEpisodes();

	const { refreshAllMediaFiles, isRefreshingAll } = useAdminRefreshAllMediaFiles();

	const statsQuery = useAdminStats();

	const { mediaFiles, total, totalPages, hasData, isLoading, isPlaceholderData, error, refetch, deletingIds, deleteMediaFile } =
		useAdminMediaFiles({
			page: currentPage,
			limit: 20,
			fileName: debouncedSearch || undefined,
			libraryId: search.libraryId,
			sortBy,
			sortOrder,
		});

	const toggleSelect = (id: string) => {
		const episodeId = mediaFiles.find((file) => file.id === id)?.episodeId ?? null;
		setSelection((current) => toggleOne(current, id, episodeId));
	};

	/** Selects every file on the page, or clears them when they are all selected already. */
	const toggleAllOnPage = () => {
		const allSelected = mediaFiles.every((file) => selection.has(file.id));
		setSelection((current) => togglePage(current, mediaFiles, allSelected));
	};

	const allOnPageSelected = mediaFiles.length > 0 && mediaFiles.every((file) => selection.has(file.id));
	const someOnPageSelected = mediaFiles.some((file) => selection.has(file.id));
	const selectedEpisodeIds = [...new Set([...selection.values()].filter((episodeId): episodeId is string => episodeId !== null))];

	const removeSelectedPreviews = async () => {
		try {
			await deleteTrickplayMany.mutateAsync([...selection.keys()]);
			clearSelection();
		} catch {
			// Toast is handled by hook
		}
	};

	const refreshSelectedFiles = async () => {
		try {
			await bulkRefreshFiles.mutateAsync([...selection.keys()]);
			clearSelection();
		} catch {
			// Toast is handled by hook
		}
	};

	const refreshSelectedEpisodes = async () => {
		try {
			await bulkRefreshEpisodes.mutateAsync(selectedEpisodeIds);
			clearSelection();
		} catch {
			// Toast is handled by hook
		}
	};

	const handleDelete = (mediaFileId: string) => deleteMediaFile(mediaFileId);

	// Typing a new query starts a new result set, so the picks go with the old
	// one (the debounced URL write then carries the change; selection clearing
	// itself happens here, in the event, not in that effect).
	const handleSearchChange = (value: string) => {
		setSearchQuery(value);
		clearSelection();
	};

	const handleSortChange = (value: string | null) => {
		if (!(value && isSortOptionValue(value))) return;

		clearSelection();
		detach(() => navigate({ search: (prev) => ({ ...prev, sort: value, page: undefined }), replace: true }));
	};

	const handleClearLibrary = () => {
		clearSelection();
		detach(() => navigate({ search: (prev) => ({ ...prev, libraryId: undefined, page: undefined }), replace: true }));
	};

	const handlePageChange = (page: number) => {
		detach(() => navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }), replace: false }));
	};

	let viewContent: ReactNode;
	if (error && !hasData) {
		viewContent = <AppErrorState error={error} onRetry={() => detach(refetch)} />;
	} else {
		viewContent = (
			<AdminSection title={m.admin_media_heading_files_list({ total })}>
				<div className="flex flex-col gap-4">
					{search.libraryId && (
						<Button variant="outline" size="sm" className="w-fit" onClick={handleClearLibrary}>
							<X className="size-3.5" />
							{m.admin_media_library_filter_clear()}
						</Button>
					)}
					{mediaFiles.length > 0 && canManageMedia && (
						<AdminSelectAll
							checked={allOnPageSelected}
							indeterminate={someOnPageSelected && !allOnPageSelected}
							onChange={() => toggleAllOnPage()}
							label={m.admin_media_select_page()}
						/>
					)}
					{selection.size > 0 && canManageMedia && (
						<MediaSelectionBarView
							selection={selection}
							selectedEpisodeIds={selectedEpisodeIds}
							pending={{
								refreshFiles: bulkRefreshFiles.isPending,
								refreshEpisodes: bulkRefreshEpisodes.isPending,
								removePreviews: deleteTrickplayMany.isPending,
								deleteFiles: bulkDeleteFiles.isPending,
							}}
							onClear={clearSelection}
							onRefreshFiles={() => detach(refreshSelectedFiles())}
							onRefreshEpisodes={() => detach(refreshSelectedEpisodes())}
							onRemovePreviews={() => detach(removeSelectedPreviews())}
							onDelete={() => {
								bulkDeleteFiles.deleteItems([...selection.keys()]);
								clearSelection();
							}}
						/>
					)}
					<MediaList
						mediaFiles={mediaFiles}
						isLoading={isLoading || isPlaceholderData}
						deletingIds={deletingIds}
						selectedIds={selectedIds}
						onToggleSelect={toggleSelect}
						onDelete={handleDelete}
						onResetSearch={() => handleSearchChange("")}
					/>

					<SimplePagination
						variant="admin"
						currentPage={currentPage}
						totalPages={totalPages}
						isLoading={isLoading || isPlaceholderData}
						onPageChange={handlePageChange}
					/>
				</div>
			</AdminSection>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<StreamBlockDialog
				isOpen={bulkDeleteFiles.streamBlock !== null}
				title={m.admin_media_delete_stream_title()}
				description={m.admin_media_delete_stream_description({ activeStreams: bulkDeleteFiles.streamBlock?.activeStreams ?? 0 })}
				confirmLabel={m.admin_media_delete_stream_confirm()}
				isPending={bulkDeleteFiles.isPending}
				onConfirm={bulkDeleteFiles.confirmStreamBlock}
				onCancel={bulkDeleteFiles.dismissStreamBlock}
			/>
			<AdminPageHeader
				title={m.admin_nav_media_files()}
				actions={
					<MediaSearchSortBar
						searchQuery={searchQuery}
						onSearchChange={handleSearchChange}
						sortOption={sortOption}
						onSortChange={handleSortChange}
						isRefreshingAll={isRefreshingAll}
						canRefreshAll={canManageMedia}
						onRefreshAll={() => detach(refreshAllMediaFiles)}
					/>
				}
			/>

			<MediaStats stats={statsQuery.data?.media} total={total} />

			{viewContent}
		</div>
	);
}
