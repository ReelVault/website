import type { MediaFileListItem } from "@reelvault/sdk";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { SearchInput } from "@/components/search-input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { m } from "@/paraglide/messages";
import { MediaFileCard } from "./media-file-card";

interface MediaFilesListProps {
	isPending: boolean;
	isError: boolean;
	hasData: boolean;
	error: Error | null;
	files: MediaFileListItem[];
	filteredFiles: MediaFileListItem[];
	metadataId?: string;
	searchQuery: string;
	onSearchChange: (value: string) => void;
	onRetry: () => void;
}

/** Search bar, loading, error and empty states, and the scrollable file cards. Shared by the files dialog and page. */
export function MediaFilesList({
	isPending,
	isError,
	hasData,
	error,
	files,
	filteredFiles,
	metadataId,
	searchQuery,
	onSearchChange,
	onRetry,
}: MediaFilesListProps) {
	const failed = isError && !hasData;
	const hasLoaded = !(isPending || failed);

	return (
		<>
			{/* SEARCH BAR (when there are many files, e.g. in a series) */}
			{files.length > 2 && (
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

				{hasLoaded && files.length === 0 && <AppEmptyState title={m.components_media_files_none_assigned()} />}

				{hasLoaded && filteredFiles.length === 0 && files.length > 0 && <AppEmptyState title={m.components_media_files_no_matches()} />}

				{filteredFiles.length > 0 && (
					<ScrollArea className="h-[60vh] w-full pr-3">
						<div className="flex flex-col gap-4 pb-4">
							{filteredFiles.map((file) => (
								<LazyRender key={file.id} minHeight={80}>
									{() => <MediaFileCard file={file} metadataId={metadataId} />}
								</LazyRender>
							))}
						</div>
					</ScrollArea>
				)}
			</div>
		</>
	);
}
