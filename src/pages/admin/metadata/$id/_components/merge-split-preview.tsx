import type { MergeConflict, MergeConflictKind, MergeCounts, SplitConflict, SplitCounts, SplitGroup } from "@reelvault/sdk/common";

import { m } from "@/paraglide/messages";

type SplitConflictKind = SplitConflict["kind"];

/** Preview and applied results share one server shape, so both render through these components. */
export function MergeCountsGrid({ counts }: { counts: MergeCounts }) {
	const rows = [
		{ label: m.admin_metadata_merge_count_sources_processed(), value: counts.sourcesProcessed },
		{ label: m.admin_metadata_merge_count_sources_deleted(), value: counts.sourcesDeleted },
		{ label: m.admin_metadata_merge_count_files_moved(), value: counts.mediaFilesMoved },
		{ label: m.admin_metadata_merge_count_seasons_transferred(), value: counts.seasonsTransferred },
		{ label: m.admin_metadata_merge_count_episodes_transferred(), value: counts.episodesTransferred },
		{ label: m.admin_metadata_merge_count_episodes_deduplicated(), value: counts.episodesDeduplicated },
		{ label: m.admin_metadata_merge_count_progress_moved(), value: counts.progressMoved },
		{ label: m.admin_metadata_merge_count_history_moved(), value: counts.historyMoved },
	];

	return (
		<dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{rows.map((row) => (
				<div key={row.label} className="border-border/70 bg-muted/30 flex flex-col gap-0.5 rounded-lg border p-2.5">
					<dt className="text-muted-foreground text-xs">{row.label}</dt>
					<dd className="text-foreground font-mono text-sm font-semibold">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

function mergeKindLabel(kind: MergeConflictKind): string {
	switch (kind) {
		case "episode_numbering":
			return m.admin_metadata_merge_conflict_episode_numbering();
		case "external_id":
			return m.admin_metadata_merge_conflict_external_id();
		case "provider_link":
			return m.admin_metadata_merge_conflict_provider_link();
		case "collection":
			return m.admin_metadata_merge_conflict_collection();
		case "provider_rating":
			return m.admin_metadata_merge_conflict_provider_rating();
		case "playlist_item":
			return m.admin_metadata_merge_conflict_playlist_item();
		case "user_rating":
			return m.admin_metadata_merge_conflict_user_rating();
		default:
			return m.admin_metadata_merge_conflict_other();
	}
}

export function MergeConflictList({ conflicts }: { conflicts: readonly MergeConflict[] }) {
	if (conflicts.length === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<p className="text-sm font-medium">{m.admin_metadata_merge_conflicts_title()}</p>
			<ul className="border-border/70 flex flex-col gap-1 rounded-lg border p-2">
				{conflicts.map((conflict) => (
					<li key={`${conflict.sourceId}:${conflict.kind}:${conflict.detail}`} className="text-xs">
						<span className="text-foreground font-medium">{mergeKindLabel(conflict.kind)}</span>
						<span className="text-muted-foreground">{` · ${conflict.detail}`}</span>
						<span className="text-muted-foreground">
							{` (${
								conflict.resolution === "reject"
									? m.admin_metadata_merge_resolution_reject()
									: m.admin_metadata_merge_resolution_target_wins()
							})`}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

export function SplitCountsGrid({ counts }: { counts: SplitCounts }) {
	const rows = [
		{ label: m.admin_metadata_split_count_groups_found(), value: counts.groupsFound },
		{ label: m.admin_metadata_split_count_groups_created(), value: counts.groupsCreated },
		{ label: m.admin_metadata_split_count_files_moved(), value: counts.mediaFilesMoved },
		{ label: m.admin_metadata_split_count_files_kept(), value: counts.mediaFilesKept },
		{ label: m.admin_metadata_split_count_seasons_moved(), value: counts.seasonsMoved },
		{ label: m.admin_metadata_split_count_episodes_moved(), value: counts.episodesMoved },
		{ label: m.admin_metadata_split_count_titles_created(), value: counts.moviesCreated + counts.groupsCreated },
	];

	return (
		<dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{rows.map((row) => (
				<div key={row.label} className="border-border/70 bg-muted/30 flex flex-col gap-0.5 rounded-lg border p-2.5">
					<dt className="text-muted-foreground text-xs">{row.label}</dt>
					<dd className="text-foreground font-mono text-sm font-semibold">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

function splitKindLabel(kind: SplitConflictKind): string {
	return kind === "shared_season" ? m.admin_metadata_split_conflict_shared_season() : m.admin_metadata_split_conflict_title_suffixed();
}

export function SplitConflictList({ conflicts }: { conflicts: readonly SplitConflict[] }) {
	if (conflicts.length === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<p className="text-sm font-medium">{m.admin_metadata_split_conflicts_title()}</p>
			<ul className="border-border/70 flex flex-col gap-1 rounded-lg border p-2">
				{conflicts.map((conflict) => (
					<li key={`${conflict.groupKey}:${conflict.kind}:${conflict.detail}`} className="text-xs">
						<span className="text-foreground font-medium">{splitKindLabel(conflict.kind)}</span>
						<span className="text-muted-foreground">{` · ${conflict.detail}`}</span>
						<span className="text-muted-foreground">
							{` (${
								conflict.resolution === "kept_on_original"
									? m.admin_metadata_split_resolution_kept_on_original()
									: m.admin_metadata_split_resolution_suffixed()
							})`}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

export function SplitGroupList({ groups }: { groups: readonly SplitGroup[] }) {
	return (
		<ul className="border-border/70 flex max-h-56 flex-col gap-2 overflow-y-auto rounded-lg border p-2">
			{groups.map((group) => (
				<li key={group.key} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs">
					<span className="text-foreground font-medium">{group.title}</span>
					<span className="text-muted-foreground">
						{m.admin_metadata_split_group_files({ count: group.fileIds.length })}
						{group.keepsOriginal ? ` · ${m.admin_metadata_split_group_original()}` : ""}
						{Object.keys(group.providerIds).length > 0 ? ` · ${m.admin_metadata_split_group_provider()}` : ""}
					</span>
				</li>
			))}
		</ul>
	);
}
