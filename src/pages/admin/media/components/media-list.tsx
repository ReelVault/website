import type { MediaFileListItem, RequireFields } from "@reelvault/sdk";
import { FileVideo } from "lucide-react";

import type { adminMediaFileFields } from "@/client/utils/fields";
import { AppEmptyState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { SkeletonGrid } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

import { MediaFileListCard } from "./media-file-list-card";

/** The exact projection the admin list requests (see use-admin-media.ts) —
 * rendering needs these only; videoStreams and the rare root columns stay
 * unfetched. */
type MediaListRow = RequireFields<MediaFileListItem, typeof adminMediaFileFields> & Pick<MediaFileListItem, "configuration">;

export function MediaList({
	mediaFiles,
	isLoading,
	deletingIds,
	selectedIds,
	onToggleSelect,
	onDelete,
	hasSearch,
	onResetSearch,
}: {
	mediaFiles: MediaListRow[];
	isLoading: boolean;
	deletingIds: Set<string>;
	selectedIds: ReadonlySet<string>;
	onToggleSelect: (id: string) => void;
	onDelete: (id: string, fileName: string) => Promise<unknown>;
	hasSearch?: boolean;
	onResetSearch?: () => void;
}) {
	if (isLoading) {
		return (
			<SkeletonGrid
				count={6}
				className="grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
				itemClassName="h-40 rounded-xl"
				aria-busy="true"
			/>
		);
	}

	if (mediaFiles.length === 0) {
		return (
			<AppEmptyState
				icon={FileVideo}
				title={m.admin_media_no_files()}
				description={hasSearch ? m.admin_media_no_files_match() : undefined}
				action={
					hasSearch && onResetSearch ? (
						<Button variant="outline" size="sm" onClick={onResetSearch}>
							{m.components_search_clear()}
						</Button>
					) : undefined
				}
			/>
		);
	}

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{mediaFiles.map((file) => (
				<LazyRender key={file.id} minHeight={160}>
					{() => (
						<MediaFileListCard
							file={file}
							isDeleting={deletingIds.has(file.id)}
							onDelete={onDelete}
							selected={selectedIds.has(file.id)}
							onToggleSelect={onToggleSelect}
						/>
					)}
				</LazyRender>
			))}
		</div>
	);
}
