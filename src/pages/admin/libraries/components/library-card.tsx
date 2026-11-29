import type { LibraryHealth, LibraryScanProgress } from "@reelvault/sdk";
import { FolderOpen, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useLibraryScanProgress } from "@/client/hooks/use-libraries";
import type { LocalLibraryWithRelations } from "@/client/local-libraries-api";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { formatDateTime, formatTimeAgo } from "@/utils/format-utils";
import { LibraryCardContextMenu } from "./library-card-context-menu";
import { LibraryCardHeader } from "./library-card-header";
import { LibraryCardMetrics } from "./library-card-metrics";
import { fileCountOf, PATH_SORT_OPTIONS, type PathSortOption, sortLibraryPaths } from "./library-card-utils";
import { LibraryHealthNotice } from "./library-health-indicator";
import { invalidLibraryPathCount, libraryPathHealthById } from "./library-health-utils";
import { LibraryPathRow } from "./library-path-row";

const PATH_SORT_LABELS: Record<PathSortOption, () => string> = {
	"path-asc": () => m.admin_libraries_paths_sort_path_asc(),
	"path-desc": () => m.admin_libraries_paths_sort_path_desc(),
	"size-desc": () => m.admin_libraries_paths_sort_size(),
};

/** Scan button text while a scan is active: queued, percent once the scan is enqueueing, otherwise plain scanning. */
function scanProgressLabel(scan: LibraryScanProgress | undefined): string {
	if (scan === undefined) return m.admin_libraries_scanning();
	if (scan.status === "pending") return m.admin_libraries_scan_queued();
	if (scan.progressPercent === null) return m.admin_libraries_scanning();

	return m.admin_libraries_scan_progress({ percent: scan.progressPercent });
}

const isPathSortOption = (value: unknown): value is PathSortOption =>
	typeof value === "string" && (PATH_SORT_OPTIONS as readonly string[]).includes(value);

const handleCopyId = (text: string, label: string) => {
	detach(copyToClipboard(text, label));
};

export function LibraryCard({
	lib,
	isScanning,
	scanningPathIds,
	isDeleting,
	onScan,
	onCancelScans,
	onPathScan,
	onDelete,
	onEdit,
	onCheckErrors,
	onShowIgnoredAssets,
	onShowScanFindings,
	health,
	onShowHealth,
}: {
	lib: LocalLibraryWithRelations;
	isScanning: boolean;
	scanningPathIds: Set<string>;
	isDeleting: boolean;
	onScan: (id: string) => void;
	onCancelScans: (id: string) => void;
	onPathScan: (libraryId: string, pathId: string) => void;
	onDelete: (id: string, name: string) => Promise<unknown>;
	onEdit: (lib: LocalLibraryWithRelations) => void;
	onCheckErrors: (libraryPaths: string[]) => void;
	onShowIgnoredAssets: (libraryId: string) => void;
	onShowScanFindings: (libraryId: string) => void;
	health: LibraryHealth | undefined;
	onShowHealth: (libraryId: string) => void;
}) {
	const paths = lib.paths;
	const scanProgress = useLibraryScanProgress().data?.data.find((scan) => scan.libraryId === lib.id);
	const [pathsExpanded, setPathsExpanded] = useState(true);
	const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
	const [pathSort, setPathSort] = useState<PathSortOption>("path-asc");
	const totalSize = lib.totalSize ?? 0;
	const mediaCount = fileCountOf(lib);
	const pathHealthById = libraryPathHealthById(health);

	return (
		<ContextMenu>
			<ContextMenuTrigger
				render={
					<Card variant="interactive" selected={isScanning} className="group relative flex flex-col justify-between overflow-hidden" />
				}
			>
				<div>
					<LibraryCardHeader
						lib={lib}
						onScan={onScan}
						onEdit={onEdit}
						onDelete={() => setIsDeleteConfirmOpen(true)}
						onCheckErrors={onCheckErrors}
						onShowIgnoredAssets={onShowIgnoredAssets}
						onShowScanFindings={onShowScanFindings}
					/>

					<CardContent size="comfortable" className="flex flex-col gap-5">
						<LibraryHealthNotice count={invalidLibraryPathCount(health)} onOpenDetails={() => onShowHealth(lib.id)} />

						<LibraryCardMetrics mediaCount={mediaCount} totalSize={totalSize} pathsCount={paths.length} />

						<Collapsible open={pathsExpanded} onOpenChange={setPathsExpanded} className="flex flex-col gap-2.5">
							<div className="flex items-center justify-between">
								<CollapsibleTrigger
									render={
										<button
											type="button"
											className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-xs font-medium transition-colors pointer-coarse:min-h-10 pointer-coarse:min-w-10"
										/>
									}
								>
									<FolderOpen className="text-primary size-3.5" />
									<span>{m.admin_libraries_source_directories_count({ pathsCount: paths.length })}</span>
								</CollapsibleTrigger>
								{paths.length > 1 && (
									<Select value={pathSort} onValueChange={(value) => isPathSortOption(value) && setPathSort(value)}>
										<SelectTrigger density="compact" className="w-auto" aria-label={m.admin_libraries_paths_sort_label()}>
											<SelectValue>{PATH_SORT_LABELS[pathSort]()}</SelectValue>
										</SelectTrigger>
										<SelectContent>
											{PATH_SORT_OPTIONS.map((option) => (
												<SelectItem key={option} value={option}>
													{PATH_SORT_LABELS[option]()}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								)}
							</div>

							<CollapsibleContent className="flex flex-col gap-2">
								{paths.length > 0 ? (
									sortLibraryPaths(lib, pathSort).map((path) => (
										<LibraryPathRow
											key={path.id}
											libraryId={lib.id}
											path={path}
											isPathScanning={isScanning || scanningPathIds.has(path.id)}
											health={pathHealthById.get(path.id)}
											onPathScan={onPathScan}
										/>
									))
								) : (
									<div className="border-border/80 rounded-lg border border-dashed p-4 text-center">
										<p className="text-muted-foreground text-xs">{m.admin_libraries_no_paths()}</p>
										<Button variant="primary-ghost" size="sm" className="mt-1.5" onClick={() => onEdit(lib)}>
											{m.admin_libraries_add_path()}
										</Button>
									</div>
								)}
							</CollapsibleContent>
						</Collapsible>
					</CardContent>

					<div className="border-border/50 bg-muted/5 text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t px-5 py-2 font-mono text-xs">
						<span>{m.common_created_at_value({ date: formatDateTime(lib.createdAt) })}</span>
						<span>{m.admin_libraries_updated_at({ date: formatTimeAgo(lib.updatedAt) })}</span>
					</div>
				</div>

				<div className="border-border/60 bg-muted/10 flex items-center gap-2.5 border-t p-4">
					<AsyncButton
						variant="default"
						size="default"
						className="h-10 flex-1 gap-2 text-sm font-medium shadow-xs sm:h-9"
						onClick={() => onScan(lib.id)}
						isPending={isScanning || scanProgress !== undefined}
						pendingLabel={scanProgressLabel(scanProgress)}
					>
						<RefreshCw className="size-3.5" />
						<span>{m.admin_libraries_scan_library()}</span>
					</AsyncButton>

					<ConfirmAction
						trigger={
							<Button
								variant="destructive-outline"
								size="icon"
								className="shrink-0"
								disabled={isDeleting}
								title={m.admin_libraries_delete_library()}
								aria-label={m.admin_libraries_delete_named({ name: lib.name })}
							>
								<Trash2 className="size-4" />
							</Button>
						}
						title={m.admin_libraries_delete_confirm({ name: lib.name })}
						description={m.admin_libraries_detach_warning()}
						confirmLabel={m.admin_libraries_delete_library()}
						onConfirm={() => onDelete(lib.id, lib.name)}
						open={isDeleteConfirmOpen}
						onOpenChange={setIsDeleteConfirmOpen}
					/>
				</div>
			</ContextMenuTrigger>

			<LibraryCardContextMenu
				onCancelScans={onCancelScans}
				lib={lib}
				onScan={onScan}
				onEdit={onEdit}
				onDelete={() => setIsDeleteConfirmOpen(true)}
				onCheckErrors={onCheckErrors}
				onShowIgnoredAssets={onShowIgnoredAssets}
				onShowScanFindings={onShowScanFindings}
				onCopyId={handleCopyId}
			/>
		</ContextMenu>
	);
}
