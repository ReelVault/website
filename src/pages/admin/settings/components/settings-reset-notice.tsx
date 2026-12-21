import { RotateCcw } from "lucide-react";

import type { AdminSettingsResetNotice } from "@/client/local-api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { formatFullDateTime } from "@/utils/format-utils";

interface SettingsResetNoticeProps {
	notice: AdminSettingsResetNotice;
	isAcknowledging: boolean;
	onAcknowledge: () => void;
}

/** One-time notice listing settings that fell back to defaults after a rollback. */
export function SettingsResetNotice({ notice, isAcknowledging, onAcknowledge }: SettingsResetNoticeProps) {
	return (
		<Alert>
			<RotateCcw className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
			<div className="min-w-0 flex-1 space-y-1.5">
				<AlertTitle>{m.admin_settings_reset_notice_title()}</AlertTitle>
				<AlertDescription>
					<div className="space-y-1">
						<p>{m.admin_settings_reset_notice_description()}</p>
						<ul className="flex flex-wrap gap-1.5">
							{notice.resetKeys.map((key) => (
								<li key={key}>
									<code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{key}</code>
								</li>
							))}
						</ul>
						<p>{m.admin_settings_reset_notice_detected({ date: formatFullDateTime(notice.detectedAt) })}</p>
						<Button type="button" variant="outline" size="sm" className="mt-1" disabled={isAcknowledging} onClick={onAcknowledge}>
							{m.admin_settings_reset_notice_dismiss()}
						</Button>
					</div>
				</AlertDescription>
			</div>
		</Alert>
	);
}
