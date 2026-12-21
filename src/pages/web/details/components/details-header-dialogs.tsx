import type { ResourceActions } from "@reelvault/sdk";
import { lazy, Suspense } from "react";

import { LazyIdentifyDialog } from "@/components/lazy-dialogs";
import { isActionAllowed } from "@/utils/action-utils";

const OfflineDownloadDialog = lazy(async () => {
	const mod = await import("@/components/offline-download-dialog");

	return { default: mod.OfflineDownloadDialog };
});

interface DetailsHeaderDialogsProps {
	metadataId: string;
	title: string;
	mediaType: "movie" | "tv_show";
	year?: string | number;
	playableMediaFileId?: string;
	downloadOpen: boolean;
	onDownloadOpenChange: (open: boolean) => void;
	actions?: ResourceActions;
	identifyOpen: boolean;
	onIdentifyOpenChange: (open: boolean) => void;
}

export function DetailsHeaderDialogs({
	metadataId,
	title,
	mediaType,
	year,
	playableMediaFileId,
	downloadOpen,
	onDownloadOpenChange,
	actions,
	identifyOpen,
	onIdentifyOpenChange,
}: DetailsHeaderDialogsProps) {
	return (
		<>
			{playableMediaFileId && downloadOpen && isActionAllowed(actions, "download") && (
				<Suspense fallback={null}>
					<OfflineDownloadDialog open={downloadOpen} onOpenChange={onDownloadOpenChange} mediaFileId={playableMediaFileId} title={title} />
				</Suspense>
			)}

			{identifyOpen && isActionAllowed(actions, "identify") && (
				<Suspense fallback={null}>
					<LazyIdentifyDialog
						metadataId={metadataId}
						mediaType={mediaType}
						initialTitle={title}
						initialYear={year === "N/A" || !year ? undefined : Number(year)}
						open={identifyOpen}
						onOpenChange={onIdentifyOpenChange}
					/>
				</Suspense>
			)}
		</>
	);
}
