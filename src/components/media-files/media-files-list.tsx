import type { MediaFileListItem } from "@reelvault/sdk";

import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { SearchInput } from "@/components/search-input";
import { SimplePagination } from "@/components/simple-pagination";
import { ScrollArea } from "@/components/ui/scroll-area";
import { m } from "@/paraglide/messages";

import { MediaFileCard } from "./media-file-card";

interface MediaFilesListProps {
	isPending: boolean;
	isError: boolean;
	isFetching: boolean;
	hasData: boolean;
	error: Error | null;
	files: MediaFileListItem[];
	total: number;
	page: number;
	totalPages: number;
	metadataId?: string;
	searchQuery: string;
	appliedSearchQuery: string;
	onSearchChange: (value: string) => void;
	onPageChange: (page: number) => void;
	onRetry: () => void;
}

function MediaFilesEmptyState({
	hasLoaded,
	hasActiveSearch,
	files,
	total,
}: {
	hasLoaded: boolean;
	hasActiveSearch: boolean;
	files: MediaFileListItem[];
	total: number;
}) {
	if (!hasLoaded || files.length > 0) return null;
	if (total > 0) return <AppEmptyState title={m.components_media_files_empty_page()} />;
	if (hasActiveSearch) return <AppEmptyState title={m.components_media_files_no_matches()} />;

	return <AppEmptyState title={m.components_media_files_none_assigned()} />;
}

/** Search bar, loading, error and empty states, pagination and the scrollable file cards of the title/episode files page. */
export function MediaFilesList({
	isPending,
	isError,
	isFetching,
	hasData,
	error,
	files,
	total,
	page,
	totalPages,
	metadataId,
	searchQuery,
	appliedSearchQuery,
	onSearchChange,
	onPageChange,
	onRetry,
}: MediaFilesListProps) {
	const failed = isError && !hasData;
	const hasLoaded = !(isPending || failed);
	const hasActiveSearch = appliedSearchQuery.length > 0;

	return (
		<>
			{/* SEARCH BAR (when there are many files, e.g. in a series, or while a search is typed) */}
			{(total > 2 || searchQuery.trim().length > 0) && (
				<div className="border-border/60 bg-background/50 shrink-0 border-b px-6 py-3">
					<SearchInput
						value={searchQuery}
						onChange={onSearchChange}
						placeholder={m.components_media_files_search_placeholder()}
						ariaLabel={m.components_media_files_search_placeholder()}
					/>
				</div>
			)}

			<div className="min-h-0 flex-1 overflow-hidden p-6 pt-4">
				{isPending && (
					<AppLoadingState label={m.components_media_files_loading()} className="border-border min-h-48 rounded-xl border border-dashed" />
				)}

				{failed && (
					<AppErrorState
						title={m.components_media_files_fetch_failed()}
						description={m.components_media_files_server_error()}
						error={error}
						onRetry={onRetry}
					/>
				)}

				<MediaFilesEmptyState hasLoaded={hasLoaded} hasActiveSearch={hasActiveSearch} files={files} total={total} />

				{files.length > 0 && (
					<ScrollArea className="h-[60vh] w-full pr-3">
						<div className="flex flex-col gap-4 pb-4">
							{files.map((file) => (
								<LazyRender key={file.id} minHeight={80}>
									{() => <MediaFileCard file={file} metadataId={metadataId} />}
								</LazyRender>
							))}
						</div>
					</ScrollArea>
				)}

				<SimplePagination currentPage={page} totalPages={totalPages} isLoading={isFetching} onPageChange={onPageChange} />
			</div>
		</>
	);
}
