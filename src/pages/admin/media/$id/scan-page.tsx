import { useNavigate, useParams } from "@tanstack/react-router";
import { Play, RefreshCw } from "lucide-react";
import { useState } from "react";

import { useAdminMediaFile, useAdminScanMediaFile } from "@/client/hooks/use-admin-media";
import { AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import {
	AdminEditorLoadingFrame,
	AdminEditorPage,
	AdminInfoPanel,
	AdminSection,
	AdminStickyActions,
	EditorMessage,
} from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { type DurationPreset, MediaFileScanConfig } from "./_components/media-file-scan-config";
import { MediaFileScanResults } from "./_components/media-file-scan-results";

/** Full-page integrity scan: configure the decode range, watch progress and read the server result. */
export default function MediaFileScanPage() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id_/scan" });
	const navigate = useNavigate();
	const mediaQuery = useAdminMediaFile(mediaFileId);
	const { scanMediaFile, isScanning, scanResult, resetScan } = useAdminScanMediaFile();
	const [durationPreset, setDurationPreset] = useState<DurationPreset>("10");
	const [customDuration, setCustomDuration] = useState("120");

	const close = () => {
		if (!isScanning) {
			resetScan();
			detach(() => navigate({ to: "/admin/media/$id", params: { id: mediaFileId } }));
		}
	};

	// null means "decode the whole file" — only the "all" preset may ask for it; an
	// empty or invalid custom value must not silently turn into a full decode.
	const parsedCustom = Number.parseInt(customDuration, 10);
	const isCustomInvalid = durationPreset === "custom" && !(parsedCustom > 0);

	const handleScan = () => {
		if (isCustomInvalid) return;

		let durationSeconds: number | null = null;
		if (durationPreset === "10") durationSeconds = 10;
		else if (durationPreset === "60") durationSeconds = 60;
		else if (durationPreset === "custom") durationSeconds = parsedCustom;

		detach(scanMediaFile({ mediaFileId, durationSeconds }));
	};

	if (mediaQuery.isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/media/$id"
				backParams={{ id: mediaFileId }}
				backLabel={m.common_back()}
				title={m.admin_media_integrity_scan()}
				label={m.admin_media_integrity_scan()}
			/>
		);
	}
	if (!mediaQuery.data) {
		return (
			<AppErrorState title={m.admin_media_failed_to_fetch_info()} error={mediaQuery.error} onRetry={() => detach(mediaQuery.refetch())} />
		);
	}

	return (
		<AdminEditorPage
			backTo="/admin/media/$id"
			backParams={{ id: mediaFileId }}
			backLabel={m.common_back()}
			title={m.admin_media_integrity_scan()}
		>
			{mediaQuery.isError && <EditorMessage message={m.admin_media_failed_to_fetch_info()} onRetry={() => detach(mediaQuery.refetch())} />}
			<AdminInfoPanel title={m.admin_media_scan_file()} defaultOpen={!scanResult}>
				<MediaFileScanConfig
					durationPreset={durationPreset}
					onDurationPresetChange={setDurationPreset}
					customDuration={customDuration}
					onCustomDurationChange={setCustomDuration}
				/>
			</AdminInfoPanel>

			{isScanning && (
				<AdminSection>
					<div className="flex flex-col items-center justify-center gap-4 py-12">
						<RefreshCw className="text-primary size-10 animate-spin" aria-hidden="true" />
						<div className="flex flex-col gap-1 text-center">
							<p className="text-foreground text-sm font-semibold">{m.admin_media_scan_in_progress()}</p>
							<p className="text-muted-foreground text-xs">{m.admin_media_scan_may_take_time()}</p>
						</div>
					</div>
				</AdminSection>
			)}

			{scanResult && !isScanning && (
				<AdminSection title={m.admin_scan_result()}>
					<MediaFileScanResults scanResult={scanResult} />
				</AdminSection>
			)}

			<AdminStickyActions>
				<Button type="button" variant="outline" disabled={isScanning} onClick={close}>
					{m.common_close()}
				</Button>
				{scanResult && !isScanning ? (
					<Button type="button" onClick={handleScan}>
						<RefreshCw className="size-3.5" aria-hidden="true" />
						{m.admin_media_run_again()}
					</Button>
				) : (
					<Button type="button" onClick={handleScan} disabled={isCustomInvalid || isScanning}>
						<Play className="size-3.5" aria-hidden="true" />
						{m.admin_media_run_scan()}
					</Button>
				)}
			</AdminStickyActions>
		</AdminEditorPage>
	);
}
