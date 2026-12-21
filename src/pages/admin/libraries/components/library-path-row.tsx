import type { LibraryPathHealth } from "@reelvault/sdk";
import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { RefreshCw } from "lucide-react";

import { AsyncButton } from "@/components/async-button";
import { CopyIcon } from "@/components/copy-icon";
import { Badge } from "@/components/ui/badge";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { formatFileSize } from "@/utils/file-utils";

import { formatStorageMode, getPathStats } from "./library-card-utils";
import { LibraryPathHealthBadge } from "./library-health-indicator";

interface LibraryPathRowProps {
	libraryId: string;
	path: LibraryWithRelations["paths"][number];
	isPathScanning: boolean;
	health?: LibraryPathHealth;
	onPathScan: (libraryId: string, pathId: string) => void;
}

export function LibraryPathRow({ libraryId, path, isPathScanning, health, onPathScan }: LibraryPathRowProps) {
	const { hasCopied: isCopied, copy: copyPath } = useCopyToClipboard();
	const { hasCopied: isKeyCopied, copy: copyStableKey } = useCopyToClipboard();
	const stats = getPathStats(path);
	const pathMode = formatStorageMode(path.metadataStorageMode);

	return (
		<div className="border-border/70 bg-muted/20 hover:bg-muted/40 flex flex-col gap-2 rounded-lg border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between">
			<div className="min-w-0 flex-1">
				<div className="flex flex-wrap items-center gap-2">
					<p className="text-foreground truncate font-mono text-xs font-medium sm:text-[0.8125rem]" title={path.path}>
						{path.path}
					</p>
					<button
						type="button"
						onClick={() => detach(copyPath(path.path, m.components_media_file_path_word()))}
						className="text-muted-foreground hover:bg-muted hover:text-foreground -m-2 inline-flex size-10 shrink-0 items-center justify-center rounded-sm transition-colors sm:m-0 sm:size-6"
						title={m.admin_libraries_copy_path()}
						aria-label={m.admin_libraries_copy_path_named({ path: path.path })}
					>
						<CopyIcon copied={isCopied} className="size-3" />
					</button>

					{!path.isActive && (
						<Badge variant="warning-outline" size="sm">
							{m.common_inactive()}
						</Badge>
					)}
					{health !== undefined && <LibraryPathHealthBadge health={health} />}
				</div>

				<div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
					<span className="text-foreground/90 font-medium tabular-nums">{m.common_files_count({ count: stats.count })}</span>
					<span>{m.common_dot_separator()}</span>
					<span className="tabular-nums">{formatFileSize(stats.size)}</span>
					{pathMode && (
						<>
							<span>{m.common_dot_separator()}</span>
							<Badge variant="outline" size="sm">
								{pathMode}
							</Badge>
						</>
					)}
					{path.stableKey && (
						<>
							<span>{m.common_dot_separator()}</span>
							<span className="text-muted-foreground/80 flex items-center gap-1 font-mono text-xs">
								<span>{m.admin_libraries_stable_key_preview({ key: path.stableKey.slice(0, 12) })}</span>
								<button
									type="button"
									onClick={() => detach(copyStableKey(path.stableKey, m.admin_libraries_stable_path_key()))}
									className="text-muted-foreground hover:text-foreground pointer-coarse:-my-3.5 pointer-coarse:inline-flex pointer-coarse:size-10 pointer-coarse:items-center pointer-coarse:justify-center"
									title={m.admin_libraries_copy_stable_key()}
									aria-label={m.admin_libraries_copy_stable_key()}
								>
									<CopyIcon copied={isKeyCopied} className="size-2.5" />
								</button>
							</span>
						</>
					)}
				</div>
			</div>

			<AsyncButton
				variant="outline"
				size="sm"
				className="h-10 shrink-0 gap-1.5 self-start px-2.5 text-xs sm:h-7 sm:self-center"
				onClick={() => onPathScan(libraryId, path.id)}
				isPending={isPathScanning}
				pendingLabel={m.common_scanning()}
			>
				<RefreshCw className="size-3" />
				<span>{m.common_scan()}</span>
			</AsyncButton>
		</div>
	);
}
