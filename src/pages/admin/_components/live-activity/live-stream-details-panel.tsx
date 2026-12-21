import type { AdminLiveStreamItem } from "@reelvault/sdk";
import { Activity, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { LiveStreamDetailsClient } from "./live-stream-details-client";
import { LiveStreamDetailsFooter } from "./live-stream-details-footer";
import { LiveStreamDetailsPipeline } from "./live-stream-details-pipeline";
import { LiveStreamDetailsSource } from "./live-stream-details-source";

interface LiveStreamDetailsPanelProps {
	stream: AdminLiveStreamItem;
	onClose: () => void;
	onTerminate: () => Promise<void>;
	onSendCommand: (type: "play" | "pause" | "stop") => Promise<void>;
	isSendingCommand: boolean;
	isTerminating: boolean;
	formattedCurrent: string;
	formattedDuration: string;
}

/** Inline telemetry for one live session; destructive stop still asks for confirmation in the footer. */
export function LiveStreamDetailsPanel({
	stream,
	onClose,
	onTerminate,
	onSendCommand,
	isSendingCommand,
	isTerminating,
	formattedCurrent,
	formattedDuration,
}: LiveStreamDetailsPanelProps) {
	const isDirect = stream.mode === "direct-stream";

	return (
		<AdminSection
			title={m.admin_session_details({ streamTitle: stream.title })}
			description={m.admin_live_stream_session_viewer({
				sessionId: stream.sessionId,
				profileName: stream.profileName,
				userName: stream.userName,
			})}
			badge={
				<Badge variant={isDirect ? "success" : "secondary"} font="mono">
					<Activity className="size-3.5" aria-hidden="true" />
					{isDirect ? m.common_direct_stream() : m.common_transcoding()}
				</Badge>
			}
			actions={
				<Button tone="muted" variant="ghost" size="sm" onClick={onClose}>
					<X className="size-3.5" aria-hidden="true" />
					{m.common_close()}
				</Button>
			}
		>
			<div className="text-muted-foreground flex flex-col gap-3">
				<LiveStreamDetailsSource stream={stream} formattedDuration={formattedDuration} />
				<LiveStreamDetailsPipeline stream={stream} isDirect={isDirect} formattedCurrent={formattedCurrent} />
				<LiveStreamDetailsClient stream={stream} />
			</div>

			<LiveStreamDetailsFooter
				stream={stream}
				onClose={onClose}
				onTerminate={onTerminate}
				onSendCommand={onSendCommand}
				isSendingCommand={isSendingCommand}
				isTerminating={isTerminating}
			/>
		</AdminSection>
	);
}
