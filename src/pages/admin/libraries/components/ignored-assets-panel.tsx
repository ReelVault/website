import { AlertTriangle, FileQuestion, X } from "lucide-react";
import type { ReactNode } from "react";

import { useLibraryIgnoredAssets } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

/** Inline, read-only list of the files a library deliberately skipped. */
export function IgnoredAssetsPanel({ libraryId, onClose }: { libraryId: string; onClose: () => void }) {
	const { data: assets, isLoading, isError, error, refetch } = useLibraryIgnoredAssets(libraryId, true);

	let assetsBody: ReactNode;
	if (isLoading) {
		assetsBody = <AppLoadingState />;
	} else if (isError && assets === undefined) {
		assetsBody = <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	} else if (!assets || assets.length === 0) {
		assetsBody = (
			<AppEmptyState
				icon={FileQuestion}
				title={m.admin_libraries_no_skipped_assets()}
				description={m.admin_libraries_sidecar_processed()}
			/>
		);
	} else {
		assetsBody = (
			<div className="flex flex-col gap-2">
				{assets.map((asset) => (
					<div key={`${asset.path}/${asset.fileName}`} className="border-border/60 bg-muted/20 flex flex-col gap-1 rounded-lg border p-3">
						<p className="text-foreground truncate font-mono text-xs" title={asset.path}>
							{asset.path}
						</p>
						<p className="text-muted-foreground truncate text-xs" title={asset.fileName}>
							{asset.fileName}
						</p>
						<p className="text-muted-foreground text-xs">{translateCode(asset.reason, m.components_unknown_reason())}</p>
					</div>
				))}
			</div>
		);
	}

	return (
		<AdminSection
			title={m.admin_libraries_skipped_assets()}
			badge={<AlertTriangle className="text-muted-foreground size-4" aria-hidden="true" />}
			actions={
				<Button tone="muted" variant="ghost" size="sm" onClick={onClose}>
					<X className="size-3.5" aria-hidden="true" />
					{m.common_close()}
				</Button>
			}
		>
			<div className="max-h-100 overflow-y-auto">{assetsBody}</div>
		</AdminSection>
	);
}
