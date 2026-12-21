import type { AdminLiveStreamItem } from "@reelvault/sdk";
import { Pause, Play, Square } from "lucide-react";
import { useState } from "react";

import { ConfirmAction } from "@/components/confirm-action";
import { CopyIcon } from "@/components/copy-icon";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { toast } from "@/utils/toast-facade";

interface LiveStreamDetailsFooterProps {
	stream: AdminLiveStreamItem;
	onClose: () => void;
	onTerminate: () => Promise<void>;
	onSendCommand: (type: "play" | "pause" | "stop") => Promise<void>;
	isSendingCommand: boolean;
	isTerminating: boolean;
}

export function LiveStreamDetailsFooter({
	stream,
	onClose,
	onTerminate,
	onSendCommand,
	isSendingCommand,
	isTerminating,
}: LiveStreamDetailsFooterProps) {
	const { hasCopied, copy } = useCopyToClipboard();
	const [isCopying, setIsCopying] = useState(false);

	const handleCopyJson = async () => {
		if (isCopying) return;

		setIsCopying(true);
		try {
			await copy(JSON.stringify(stream, null, 2), m.common_json_label());
		} catch {
			// copy() toasts clipboard failures itself; this covers serialization.
			toast.error(m.utils_copy_failed_label({ label: m.common_json_label() }));
		}
		setIsCopying(false);
	};

	return (
		<div className="mt-2 flex flex-row flex-wrap items-center justify-between gap-2 border-t pt-2">
			<Button
				type="button"
				variant="outline"
				size="sm"
				onClick={() => {
					detach(handleCopyJson());
				}}
				disabled={isCopying}
				title={m.admin_live_copy_raw_json_hint()}
			>
				<CopyIcon copied={hasCopied} />
				<span>{m.common_copy_json()}</span>
			</Button>

			<div className="flex items-center gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => {
						detach(onSendCommand("pause"));
					}}
					disabled={isSendingCommand}
					title={m.admin_live_remote_pause_aria()}
				>
					<Pause className="text-warning size-3.5 fill-current" />
					<span>{m.admin_logs_paused()}</span>
				</Button>

				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => {
						detach(onSendCommand("play"));
					}}
					disabled={isSendingCommand}
					title={m.admin_live_remote_resume_title()}
				>
					<Play className="text-primary size-3.5 fill-current" />
					<span>{m.admin_resume()}</span>
				</Button>

				<ConfirmAction
					title={m.admin_live_stop_title()}
					description={m.admin_live_stop_confirm({ title: stream.title, viewer: stream.profileName })}
					confirmLabel={m.admin_live_stop_session()}
					onConfirm={onTerminate}
					trigger={
						<Button type="button" variant="destructive" size="sm" disabled={isTerminating}>
							<Square className="size-3 fill-current" />
							<span>{m.admin_live_stop_session()}</span>
						</Button>
					}
				/>

				<Button type="button" variant="secondary" size="sm" onClick={onClose}>
					{m.common_close()}
				</Button>
			</div>
		</div>
	);
}
