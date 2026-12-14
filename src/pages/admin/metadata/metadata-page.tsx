import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
	type ADMIN_METADATA_SORTS,
	type AdminMetadataBrowseFilters,
	useAdminMetadata,
	useBulkDeleteMetadata,
	useBulkRefreshMetadataImages,
} from "@/client/hooks/use-admin-metadata";
import { useAdminStats } from "@/client/hooks/use-admin-stats";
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
import { MetadataBrowseFilters } from "./_components/metadata-browse-filters";
import { MetadataFilterBar } from "./_components/metadata-filter-bar";
import { adminMetadataParamsFromSearch, type MediaFilter } from "./_components/metadata-filter-bar.utils";
import { MetadataHeaderActions } from "./_components/metadata-header-actions";
import { MetadataList } from "./_components/metadata-list";
import { MetadataStats } from "./_components/metadata-stats";

function getSectionTitle(mediaFilter: MediaFilter, total: number): string {
	let title: string;
	switch (mediaFilter) {
		case "all":
			title = m.admin_metadata_view_catalog({ total });
			break;
		case "low_confidence":
			title = m.admin_metadata_view_low_matches({ total });
			break;
		case "missing_translation":
			title = m.admin_metadata_view_missing_translations({ total });
			break;
		case "without_media":
			title = m.admin_metadata_view_orphans({ total });
			break;
		case "with_media":
			title = m.admin_metadata_view_with_files({ total });
			break;
		default:
			title = m.admin_metadata_view_catalog({ total });
			break;
	}

	return title;
}

function toggleOneId(current: ReadonlySet<string>, id: string): ReadonlySet<string> {
	const next = new Set(current);
	if (next.has(id)) next.delete(id);
	else next.add(id);

	return next;
}

function togglePageIds(current: ReadonlySet<string>, pageIds: string[], allSelected: boolean): ReadonlySet<string> {
	const next = new Set(current);
	for (const id of pageIds) {
		if (allSelected) next.delete(id);
		else next.add(id);
	}

	return next;
}

/** Titles named in the destructive dialog before the rest collapse into a count. */
const SELECTED_TITLES_SHOWN = 5;

function MetadataSelectionBar({
	itemCount,
	selectedIds,
	selectedTitles,
	allOnPageSelected,
	someOnPageSelected,
	canEdit,
	canDelete,
	pending,
	onToggleAll,
	onClear,
	onRefreshArtwork,
	onDelete,
}: {
	itemCount: number;
	selectedIds: ReadonlySet<string>;
	/** Titles of the selected rows present on the current page, in page order. */
	selectedTitles: readonly string[];
	allOnPageSelected: boolean;
	someOnPageSelected: boolean;
	canEdit: boolean;
	canDelete: boolean;
	pending: { refreshArtwork: boolean; delete: boolean };
	onToggleAll: () => void;
	onClear: () => void;
	onRefreshArtwork: () => void;
	onDelete: () => void;
}) {
	if (itemCount === 0 || !(canEdit || canDelete)) return null;

	const shownTitles = selectedTitles.slice(0, SELECTED_TITLES_SHOWN);
	const beyondShown = selectedTitles.length - shownTitles.length;
	const offPageCount = selectedIds.size - selectedTitles.length;

	return (
		<div className="flex flex-wrap items-center justify-between gap-3">
			<AdminSelectAll
				checked={allOnPageSelected}
				indeterminate={someOnPageSelected && !allOnPageSelected}
				onChange={onToggleAll}
				label={m.admin_metadata_select_all()}
			/>
			{selectedIds.size > 0 && (
				<AdminSelectionBar
					countLabel={m.admin_metadata_selected_count({ count: selectedIds.size })}
					clearLabel={m.admin_metadata_clear_selection()}
					onClear={onClear}
				>
					{canEdit && (
						<Button size="sm" variant="outline" disabled={pending.refreshArtwork} onClick={onRefreshArtwork}>
							{m.admin_metadata_refresh_artwork_selected()}
						</Button>
					)}
					{canDelete && (
						<ConfirmAction
							trigger={
								<Button size="sm" variant="destructive-outline" disabled={pending.delete}>
									{m.admin_metadata_delete_selected()}
								</Button>
							}
							title={m.admin_metadata_delete_selected_title({ count: selectedIds.size })}
							description={
								<>
									{m.admin_metadata_delete_selected_description()}
									{shownTitles.length > 0 && (
										<span className="mt-2 block">
											{shownTitles.join(", ")}
											{beyondShown > 0 && ` ${m.admin_metadata_delete_selected_more({ count: beyondShown })}`}
										</span>
									)}
									{offPageCount > 0 && (
										<span className="mt-1 block">{m.admin_metadata_delete_selected_off_page({ count: offPageCount })}</span>
									)}
								</>
							}
							confirmLabel={m.admin_metadata_delete_selected()}
							onConfirm={onDelete}
						/>
					)}
				</AdminSelectionBar>
			)}
		</div>
	);
}

export default function AdminMetadataPage() {
	const search = useSearch({ from: "/admin/metadata/" });
	const navigate = useNavigate({ from: "/admin/metadata/" });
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
	// Selection spans the pages shown while it lasts (page and sort changes keep
	// it), but a filter change starts a new result set: picks from the previous
	// set are cleared so a bulk action never touches titles the current filter
	// no longer shows.
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const clearSelection = () => setSelectedIds(new Set());

	useEffect(() => {
		if (urlQuery !== lastWrittenQuery.current) {
			lastWrittenQuery.current = urlQuery;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setSearchQuery(urlQuery);
			// An external ?q= change (back/forward, a pasted link) is a new
			// result set too, so the picks from the previous query go with it.
			setSelectedIds(new Set());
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
	const {
		page: currentPage,
		mediaFilter,
		typeFilter,
		sort,
		browse,
		hasMediaFiles,
		isLowConfidence,
		isMissingTranslation,
	} = adminMetadataParamsFromSearch(search);
	// An external change of the result-set params (filter, type or any browse
	// field — a pasted link, back/forward) starts a new result set just like
	// the handler-driven changes clear the picks above, so the tuple is
	// serialized explicitly and the selection dropped when it moves. Page and
	// sort deliberately keep the picks; q has its own resync above.
	const selectionViewKey = [
		mediaFilter,
		typeFilter ?? "",
		browse.yearFrom ?? "",
		browse.yearTo ?? "",
		browse.minMatchScore ?? "",
		browse.startsWith ?? "",
		browse.status ?? "",
	].join("|");
	const previousSelectionViewKey = useRef(selectionViewKey);

	useEffect(() => {
		if (previousSelectionViewKey.current !== selectionViewKey) {
			previousSelectionViewKey.current = selectionViewKey;
			setSelectedIds(new Set());
		}
	}, [selectionViewKey]);

	const { hasPermission } = useViewer();
	const canEditMetadata = hasPermission("metadata.edit");
	const canDeleteMetadata = hasPermission("metadata.delete");

	const statsQuery = useAdminStats();

	const {
		data,
		hasData,
		isLoading,
		isFetching,
		isPlaceholderData,
		error,
		refetch,
		deletingIds,
		deleteMetadata,
		deleteOrphans,
		isDeletingOrphans,
		refreshAllMetadata,
		isRefreshingAll,
		refreshMissingTranslations,
		isRefreshingMissingTranslations,
	} = useAdminMetadata(
		currentPage,
		20,
		debouncedSearch,
		hasMediaFiles,
		isLowConfidence ? true : undefined,
		isMissingTranslation ? true : undefined,
		{ type: typeFilter, sort, ...browse },
	);

	const handleDelete = (id: string, title: string) => deleteMetadata({ id, title });

	// Typing a new query starts a new result set, so the picks go with the old
	// one (the debounced URL write then carries the change; selection clearing
	// itself happens here, in the event, not in that effect).
	const handleSearchQueryChange = (value: string) => {
		setSearchQuery(value);
		clearSelection();
	};

	const handleFilterChange = (value: MediaFilter) => {
		clearSelection();
		detach(() =>
			navigate({ search: (prev) => ({ ...prev, filter: value !== "all" ? value : undefined, page: undefined }), replace: true }),
		);
	};

	const handleTypeChange = (value: "movie" | "tv_show" | undefined) => {
		clearSelection();
		detach(() => navigate({ search: (prev) => ({ ...prev, type: value, page: undefined }), replace: true }));
	};

	const bulkRefreshArtwork = useBulkRefreshMetadataImages();
	const bulkDeleteMetadata = useBulkDeleteMetadata();
	const allOnPageSelected = data.data.length > 0 && data.data.every((item) => selectedIds.has(item.id));
	const someOnPageSelected = data.data.some((item) => selectedIds.has(item.id));

	const toggleSelect = (id: string) => {
		setSelectedIds((current) => toggleOneId(current, id));
	};

	/** Selects every title on the page, or clears them when they are all selected already. */
	const toggleAllOnPage = () => {
		const pageIds = data.data.map((item) => item.id);
		setSelectedIds((current) => togglePageIds(current, pageIds, allOnPageSelected));
	};

	const refreshSelectedArtwork = async () => {
		try {
			await bulkRefreshArtwork.mutateAsync([...selectedIds]);
			clearSelection();
		} catch {
			// Toast is handled by the hook
		}
	};

	const handleSortChange = (value: keyof typeof ADMIN_METADATA_SORTS) => {
		detach(() =>
			navigate({ search: (prev) => ({ ...prev, sort: value === "recent" ? undefined : value, page: undefined }), replace: true }),
		);
	};

	// The browse patch names are the URL params, so it merges straight into the search.
	const handleBrowseChange = (patch: AdminMetadataBrowseFilters) => {
		clearSelection();
		detach(() => navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }), replace: true }));
	};

	const handlePageChange = (page: number) => {
		detach(() => navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }), replace: false }));
	};

	return (
		<div className="flex flex-col gap-6">
			<StreamBlockDialog
				isOpen={bulkDeleteMetadata.streamBlock !== null}
				title={m.admin_metadata_delete_stream_title()}
				description={m.admin_metadata_delete_stream_description({ activeStreams: bulkDeleteMetadata.streamBlock?.activeStreams ?? 0 })}
				confirmLabel={m.admin_metadata_delete_stream_confirm()}
				isPending={bulkDeleteMetadata.isPending}
				onConfirm={bulkDeleteMetadata.confirmStreamBlock}
				onCancel={bulkDeleteMetadata.dismissStreamBlock}
			/>
			<AdminPageHeader
				title={m.admin_nav_metadata()}
				actions={
					<MetadataHeaderActions
						canEdit={canEditMetadata}
						canDelete={canDeleteMetadata}
						isRefreshingAll={isRefreshingAll}
						isDeletingOrphans={isDeletingOrphans}
						isFetching={isFetching}
						onRefreshAll={() => detach(refreshAllMetadata)}
						onDeleteOrphans={() => detach(deleteOrphans)}
						onRefetch={() => detach(refetch)}
						onRefreshFlagged={isMissingTranslation ? () => detach(refreshMissingTranslations) : undefined}
						isRefreshingFlagged={isRefreshingMissingTranslations}
					/>
				}
			/>

			<div className="flex flex-col gap-3">
				<MetadataFilterBar
					searchQuery={searchQuery}
					onSearchChange={handleSearchQueryChange}
					mediaFilter={mediaFilter}
					onFilterChange={handleFilterChange}
					typeFilter={typeFilter}
					onTypeChange={handleTypeChange}
					sort={sort}
					onSortChange={handleSortChange}
				/>
				<MetadataBrowseFilters filters={browse} onChange={handleBrowseChange} />
			</div>

			<MetadataStats stats={statsQuery.data?.metadata} total={data.total} />

			{error && !hasData ? (
				<AppErrorState error={error} onRetry={() => detach(refetch)} />
			) : (
				<AdminSection title={getSectionTitle(mediaFilter, data.total ?? data.data.length)}>
					<div className="flex flex-col gap-4">
						<MetadataSelectionBar
							itemCount={data.data.length}
							selectedIds={selectedIds}
							selectedTitles={data.data.filter((item) => selectedIds.has(item.id)).map((item) => item.title)}
							allOnPageSelected={allOnPageSelected}
							someOnPageSelected={someOnPageSelected}
							canEdit={canEditMetadata}
							canDelete={canDeleteMetadata}
							pending={{ refreshArtwork: bulkRefreshArtwork.isPending, delete: bulkDeleteMetadata.isPending }}
							onToggleAll={toggleAllOnPage}
							onClear={clearSelection}
							onRefreshArtwork={() => detach(refreshSelectedArtwork())}
							onDelete={() => {
								bulkDeleteMetadata.deleteItems([...selectedIds]);
								clearSelection();
							}}
						/>
						<MetadataList
							metadata={data.data}
							isLoading={isLoading || isPlaceholderData}
							deletingIds={deletingIds}
							isOrphanView={mediaFilter === "without_media"}
							onDelete={handleDelete}
							onResetSearch={() => {
								setSearchQuery("");
								clearSelection();
							}}
							selectedIds={selectedIds}
							onToggleSelect={toggleSelect}
						/>

						<SimplePagination
							variant="admin"
							currentPage={currentPage}
							totalPages={data.totalPages}
							isLoading={isLoading || isPlaceholderData}
							onPageChange={handlePageChange}
						/>
					</div>
				</AdminSection>
			)}
		</div>
	);
}
