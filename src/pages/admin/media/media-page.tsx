import { useNavigate, useSearch } from "@tanstack/react-router";
import { X } from "lucide-react";
import type { ReactNode } from "react";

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
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { useSelection } from "@/hooks/use-selection";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection, AdminSelectAll, AdminSelectionBar } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { MediaList } from "./components/media-list";
import { MediaSearchSortBar } from "./components/media-search-sort-bar";
import { adminMediaFilesParamsFromSearch, isSortOptionValue } from "./components/media-search-sort-bar.utils";
import { MediaStats } from "./components/media-stats";
import { TrickplayDeleteDescription } from "./components/trickplay-delete-description";

type MediaFile = ReturnType<typeof useAdminMediaFiles>["mediaFiles"][number];

/** Select-all for the current page, shown only when the viewer may manage media and the page has files. */
function SelectAllRow({
	mediaFiles,
	canManageMedia,
	selectedIds,
	onToggleAll,
}: {
	mediaFiles: MediaFile[];
	canManageMedia: boolean;
	selectedIds: ReadonlySet<string>;
	onToggleAll: () => void;
}) {
	if (mediaFiles.length === 0 || !canManageMedia) return null;

	const allSelected = mediaFiles.every((file) => selectedIds.has(file.id));
	const someSelected = mediaFiles.some((file) => selectedIds.has(file.id));

	return (
		<AdminSelectAll
			checked={allSelected}
			indeterminate={someSelected && !allSelected}
			onChange={onToggleAll}
			label={m.admin_media_select_page()}
		/>
	);
}

/** Clears the library filter, present only while one is applied. */
function LibraryFilterClear({ libraryId, onClear }: { libraryId: string | undefined; onClear: () => void }) {
	if (!libraryId) return null;

	return (
		<Button variant="outline" size="sm" className="w-fit" onClick={onClear}>
			<X className="size-3.5" />
			{m.admin_media_library_filter_clear()}
		</Button>
	);
}

function MediaSelectionBarView({
	selectedIds,
	selectedEpisodeIds,
	canManageMedia,
	pending,
	onClear,
	onRefreshFiles,
	onRefreshEpisodes,
	onRemovePreviews,
	onDelete,
}: {
	selectedIds: string[];
	selectedEpisodeIds: string[];
	canManageMedia: boolean;
	pending: { refreshFiles: boolean; refreshEpisodes: boolean; removePreviews: boolean; deleteFiles: boolean };
	onClear: () => void;
	onRefreshFiles: () => void;
	onRefreshEpisodes: () => void;
	onRemovePreviews: () => void;
	onDelete: () => void;
}) {
	if (!canManageMedia || selectedIds.length === 0) return null;

	return (
		<AdminSelectionBar
			countLabel={m.admin_media_selected_count({ count: selectedIds.length })}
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
				title={m.admin_media_remove_previews_confirm_title({ count: selectedIds.length })}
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
				title={m.admin_media_delete_selected_title({ count: selectedIds.length })}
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
	// Bulk selection spans the pages shown while it lasts; the toolbar says how many files it holds. Each selected
	// file keeps its episode id, so the episodes of the selection can be refreshed even from another page.
	// A search, sort or library change starts a new result set and clears the picks, so a bulk action
	// never touches files the current view no longer shows.
	// An external change of the sort or library filter (a pasted link,
	// back/forward) starts a new result set just like the handlers below, so
	// the picks are dropped when it moves. Page changes keep them; q has its
	// own resync below.
	const {
		clearSelection,
		deselectKey,
		selectedItems,
		selectedKeys: selectedIds,
		toggle,
		toggleAllOnPage,
	} = useSelection<MediaFile>({
		getKey: (file) => file.id,
		viewKey: `${search.libraryId ?? ""}|${search.sort ?? ""}`,
	});

	// The search input is local state; the debounced copy writes ?q= (replace)
	// and feeds the query, so typing does not run a router transaction per
	// keystroke. Back/refresh restore from the URL; an external change is a
	// new result set too, so it drops the picks with it.
	const {
		debouncedValue: debouncedSearch,
		inputValue: searchQuery,
		setInputValue: setSearchQuery,
	} = useDebouncedSearchParam({
		debouncedUrlWrite: true,
		delay: 500,
		onChange: (next) => detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true })),
		onExternalChange: clearSelection,
		value: search.q ?? "",
	});
	// The builder the route loader prefetches with: same validated search, same params.
	const { sortOption, page: currentPage, sortBy, sortOrder } = adminMediaFilesParamsFromSearch(search);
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
		const file = mediaFiles.find((candidate) => candidate.id === id);
		if (file) toggle(file);
		else if (selectedIds.has(id)) deselectKey(id);
	};

	const selectedEpisodeIds = [
		...new Set(selectedItems.map((file) => file.episodeId).filter((episodeId): episodeId is string => episodeId !== null)),
	];

	const removeSelectedPreviews = async () => {
		try {
			await deleteTrickplayMany.mutateAsync([...selectedIds]);
			clearSelection();
		} catch {
			// Toast is handled by hook
		}
	};

	const refreshSelectedFiles = async () => {
		try {
			await bulkRefreshFiles.mutateAsync([...selectedIds]);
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

	const listPending = isLoading || isPlaceholderData;

	let viewContent: ReactNode;
	if (error && !hasData) {
		viewContent = <AppErrorState error={error} onRetry={() => detach(refetch)} />;
	} else {
		viewContent = (
			<AdminSection title={m.admin_media_heading_files_list({ total })}>
				<div className="flex flex-col gap-4">
					<LibraryFilterClear libraryId={search.libraryId} onClear={handleClearLibrary} />
					<SelectAllRow
						mediaFiles={mediaFiles}
						canManageMedia={canManageMedia}
						selectedIds={selectedIds}
						onToggleAll={() => toggleAllOnPage(mediaFiles)}
					/>
					<MediaSelectionBarView
						selectedIds={selectedItems.map((file) => file.id)}
						selectedEpisodeIds={selectedEpisodeIds}
						canManageMedia={canManageMedia}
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
							bulkDeleteFiles.deleteItems([...selectedIds]);
							clearSelection();
						}}
					/>
					<MediaList
						mediaFiles={mediaFiles}
						isLoading={listPending}
						deletingIds={deletingIds}
						selectedIds={selectedIds}
						onToggleSelect={toggleSelect}
						onDelete={handleDelete}
						hasSearch={searchQuery.trim() !== ""}
						onResetSearch={() => handleSearchChange("")}
					/>

					<SimplePagination
						variant="admin"
						currentPage={currentPage}
						totalPages={totalPages}
						isLoading={listPending}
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
