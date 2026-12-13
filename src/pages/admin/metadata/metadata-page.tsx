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
import { isAdminMetadataSort, isAdminMetadataType, type MediaFilter } from "./_components/metadata-filter-bar.utils";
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

function resolveMediaFilter(value: string | undefined): MediaFilter {
	return value === "with_media" || value === "without_media" || value === "low_confidence" || value === "missing_translation"
		? value
		: "all";
}

function resolveHasMediaFiles(mediaFilter: MediaFilter): boolean | undefined {
	if (mediaFilter === "with_media") return true;
	if (mediaFilter === "without_media") return false;

	return undefined;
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

function MetadataSelectionBar({
	itemCount,
	selectedIds,
	allOnPageSelected,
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
	allOnPageSelected: boolean;
	canEdit: boolean;
	canDelete: boolean;
	pending: { refreshArtwork: boolean; delete: boolean };
	onToggleAll: () => void;
	onClear: () => void;
	onRefreshArtwork: () => void;
	onDelete: () => void;
}) {
	if (itemCount === 0 || !(canEdit || canDelete)) return null;

	return (
		<div className="flex flex-wrap items-center justify-between gap-3">
			<AdminSelectAll checked={allOnPageSelected} onChange={onToggleAll} label={m.admin_metadata_select_all()} />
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
							description={m.admin_metadata_delete_selected_description()}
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

	useEffect(() => {
		if (urlQuery !== lastWrittenQuery.current) {
			lastWrittenQuery.current = urlQuery;
			setSearchQuery(urlQuery);
		}
	}, [urlQuery]);

	const debouncedSearch = useDebounce({ value: searchQuery, delay: 500 });

	useEffect(() => {
		const next = debouncedSearch || undefined;
		if (next !== (urlQuery || undefined)) {
			lastWrittenQuery.current = next ?? "";
			detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true }));
		}
	}, [debouncedSearch, navigate, urlQuery]);
	const currentPage = search.page ?? 1;
	const { hasPermission } = useViewer();
	const canEditMetadata = hasPermission("metadata.edit");
	const canDeleteMetadata = hasPermission("metadata.delete");
	const mediaFilter = resolveMediaFilter(search.filter);
	const typeFilter = isAdminMetadataType(search.type) ? search.type : undefined;
	const sort = isAdminMetadataSort(search.sort) ? search.sort : "recent";
	const browse: AdminMetadataBrowseFilters = {
		yearFrom: search.yearFrom,
		yearTo: search.yearTo,
		minMatchScore: search.minMatchScore,
		startsWith: search.startsWith,
		status: search.status,
	};

	const hasMediaFiles = resolveHasMediaFiles(mediaFilter);
	const isLowConfidence = mediaFilter === "low_confidence";
	const isMissingTranslation = mediaFilter === "missing_translation";

	const statsQuery = useAdminStats();

	const {
		data,
		isLoading,
		isFetching,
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

	const handleFilterChange = (value: MediaFilter) => {
		detach(() =>
			navigate({ search: (prev) => ({ ...prev, filter: value !== "all" ? value : undefined, page: undefined }), replace: true }),
		);
	};

	const handleTypeChange = (value: "movie" | "tv_show" | undefined) => {
		detach(() => navigate({ search: (prev) => ({ ...prev, type: value, page: undefined }), replace: true }));
	};

	// Selection spans the pages shown while it lasts, like the admin people list.
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const bulkRefreshArtwork = useBulkRefreshMetadataImages();
	const bulkDeleteMetadata = useBulkDeleteMetadata();
	const allOnPageSelected = data.data.length > 0 && data.data.every((item) => selectedIds.has(item.id));

	const toggleSelect = (id: string) => {
		setSelectedIds((current) => toggleOneId(current, id));
	};

	/** Selects every title on the page, or clears them when they are all selected already. */
	const toggleAllOnPage = () => {
		const pageIds = data.data.map((item) => item.id);
		setSelectedIds((current) => togglePageIds(current, pageIds, allOnPageSelected));
	};

	const clearSelection = () => setSelectedIds(new Set());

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
					onSearchChange={setSearchQuery}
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

			{error ? (
				<AppErrorState error={error} onRetry={() => detach(refetch)} />
			) : (
				<AdminSection title={getSectionTitle(mediaFilter, data.total)}>
					<div className="flex flex-col gap-4">
						<MetadataSelectionBar
							itemCount={data.data.length}
							selectedIds={selectedIds}
							allOnPageSelected={allOnPageSelected}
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
							isLoading={isLoading || isFetching}
							deletingIds={deletingIds}
							isOrphanView={mediaFilter === "without_media"}
							onDelete={handleDelete}
							onResetSearch={() => setSearchQuery("")}
							selectedIds={selectedIds}
							onToggleSelect={toggleSelect}
						/>

						<SimplePagination
							variant="admin"
							currentPage={currentPage}
							totalPages={data.totalPages}
							isLoading={isLoading || isFetching}
							onPageChange={handlePageChange}
						/>
					</div>
				</AdminSection>
			)}
		</div>
	);
}
