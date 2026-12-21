import type { MediaMarker } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Clock, Copy, Play, Trash2 } from "lucide-react";

import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { formatDateTime, formatTimestamp } from "@/utils/format-utils";

import { TYPE_CONFIG } from "./marker-types";

interface MarkerMobileCardProps {
	marker: MediaMarker;
	onOpenEdit: (marker: MediaMarker) => void;
	onDelete: (marker: MediaMarker) => void;
	onCopy: (text: string, label: string) => void;
}

export function MarkerMobileCard({ marker, onOpenEdit, onDelete, onCopy }: MarkerMobileCardProps) {
	const config = TYPE_CONFIG[marker.type];
	const isPoint = marker.type === "highlight" || marker.startSeconds === marker.endSeconds;
	// One distinguishing label for the row actions: the marker's own label, or its type with the time range it covers.
	const markerLabel =
		marker.label ??
		(isPoint
			? `${config.label} ${formatTimestamp(marker.startSeconds)}`
			: `${config.label} ${formatTimestamp(marker.startSeconds)}–${formatTimestamp(marker.endSeconds)}`);

	return (
		<Card key={marker.id}>
			<CardContent className="flex flex-col gap-3">
				<div className="flex items-start justify-between gap-2">
					<div className="flex flex-col gap-1">
						<Badge variant={config.badgeVariant}>{config.label}</Badge>
						{marker.label && (
							<p className="text-foreground text-sm font-medium">{m.components_media_quoted_label({ label: marker.label })}</p>
						)}
					</div>
					<Badge variant="secondary" font="mono">
						{marker.source}
					</Badge>
				</div>

				<div className="text-muted-foreground flex items-center gap-2 font-mono text-xs">
					<Clock className="size-3.5" />
					{isPoint ? (
						<span className="text-destructive font-semibold">{formatTimestamp(marker.startSeconds)}</span>
					) : (
						<span>
							{m.admin_markers_time_range_with_duration({
								start: formatTimestamp(marker.startSeconds),
								end: formatTimestamp(marker.endSeconds),
								duration: formatTimestamp(marker.endSeconds - marker.startSeconds),
							})}
						</span>
					)}
				</div>

				<div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
					<div className="flex items-center gap-1.5 font-mono">
						<span>{m.admin_markers_file_label()}</span>
						<Link to="/admin/media/$id" params={{ id: marker.mediaFileId }} preloadDelay={250} className="text-primary hover:underline">
							{m.common_truncated_id({ id: marker.mediaFileId.slice(0, 10) })}
						</Link>
						<Button
							variant="ghost"
							size="icon-sm"
							onClick={() => onCopy(marker.mediaFileId, m.admin_media_video_id())}
							title={m.admin_markers_copy_file_id()}
							aria-label={m.admin_markers_copy_file_id_named({ label: markerLabel })}
						>
							<Copy className="text-muted-foreground size-3" />
						</Button>
					</div>
					<span>{formatDateTime(marker.createdAt)}</span>
				</div>

				<div className="border-border/80 flex items-center justify-between border-t pt-3">
					<Button
						size="sm"
						variant="ghost"
						nativeButton={false}
						render={
							<Link to="/player/$id" params={{ id: marker.mediaFileId }} preloadDelay={250} target="_blank" rel="noopener noreferrer" />
						}
					>
						<Play className="size-3.5" />
						{m.common_player_word()}
					</Button>

					<div className="flex items-center gap-1.5">
						<Button size="sm" variant="outline" onClick={() => onOpenEdit(marker)}>
							{m.common_edit()}
						</Button>
						<ConfirmAction
							trigger={
								<Button
									tone="muted"
									size="sm"
									variant="ghost"
									className="w-10 sm:w-8"
									title={m.admin_markers_delete_marker()}
									aria-label={m.admin_markers_delete_marker_named({ label: markerLabel })}
								>
									<Trash2 className="size-3.5" />
								</Button>
							}
							title={m.admin_markers_delete_marker()}
							description={m.admin_markers_removal_notice_short()}
							confirmLabel={m.common_delete()}
							onConfirm={() => {
								onDelete(marker);
							}}
						/>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
