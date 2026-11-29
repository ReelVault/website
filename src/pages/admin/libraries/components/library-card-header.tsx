import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
	AlertTriangle,
	Clapperboard,
	Copy,
	FileVideo,
	FileWarning,
	MoreVertical,
	Pencil,
	RefreshCw,
	ScanSearch,
	Trash2,
	Tv,
	Video,
} from "lucide-react";
import type { LocalLibraryType, LocalLibraryWithRelations } from "@/client/local-libraries-api";
import { CopyIcon } from "@/components/copy-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { formatStorageMode, libraryTypeLabel } from "./library-card-utils";

interface LibraryCardHeaderProps {
	lib: LocalLibraryWithRelations;
	onScan: (id: string) => void;
	onEdit: (lib: LocalLibraryWithRelations) => void;
	/** Opens the card's delete confirmation. */
	onDelete: () => void;
	onCheckErrors: (libraryPaths: string[]) => void;
	onShowIgnoredAssets: (libraryId: string) => void;
	onShowScanFindings: (libraryId: string) => void;
}

function typeIcon(type: LocalLibraryType) {
	if (type === "movies") return <Clapperboard className="size-5" />;
	if (type === "local_videos") return <Video className="size-5" />;

	return <Tv className="size-5" />;
}

function typeBadgeVariant(type: LocalLibraryType) {
	if (type === "movies") return "default";
	if (type === "local_videos") return "outline";

	return "secondary";
}

export function LibraryCardHeader({
	lib,
	onScan,
	onEdit,
	onDelete,
	onCheckErrors,
	onShowIgnoredAssets,
	onShowScanFindings,
}: LibraryCardHeaderProps) {
	const { hasCopied, copy } = useCopyToClipboard();
	const isMovie = lib.type === "movies";
	const globalStorageMode = formatStorageMode(lib.metadataStorageMode);

	const handleCopyId = () => copy(lib.id, m.admin_libraries_library_id());

	return (
		<CardHeader className="flex flex-row items-start justify-between gap-4">
			<div className="flex min-w-0 items-center gap-3.5">
				<div
					className={cn(
						"flex size-11 shrink-0 items-center justify-center rounded-xl border font-semibold shadow-xs",
						isMovie
							? "border-primary/20 bg-primary/10 text-primary"
							: "border-secondary-foreground/20 bg-secondary/20 text-secondary-foreground",
					)}
				>
					{typeIcon(lib.type)}
				</div>

				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2">
						<h2 className="text-foreground truncate text-lg font-semibold tracking-tight sm:text-xl">{lib.name}</h2>
						<Badge variant={typeBadgeVariant(lib.type)} size="sm" transform="capitalize">
							{libraryTypeLabel(lib.type)}
						</Badge>
						{globalStorageMode && (
							<Badge tone="muted" variant="outline" size="sm">
								{globalStorageMode}
							</Badge>
						)}
					</div>
					<div className="text-muted-foreground/80 mt-0.5 flex items-center gap-1.5 font-mono text-xs">
						<span>{m.common_short_id({ id: lib.id.slice(0, 16) })}</span>
						<button
							type="button"
							onClick={() => {
								detach(handleCopyId());
							}}
							className="text-muted-foreground/60 hover:text-foreground -m-2.5 inline-flex size-10 items-center justify-center rounded-sm sm:m-0 sm:size-5"
							title={m.admin_libraries_copy_full_id()}
							aria-label={m.admin_libraries_copy_full_id()}
						>
							<CopyIcon copied={hasCopied} className="size-3" />
						</button>
					</div>
				</div>
			</div>

			<div className="flex shrink-0 items-center gap-1.5">
				<Button
					variant="outline"
					size="sm-comfortable"
					nativeButton={false}
					render={<Link to="/admin/media" search={{ libraryId: lib.id }} />}
					title={m.admin_libraries_show_files()}
				>
					<FileVideo className="text-primary size-3.5" />
					<span className="hidden sm:inline">{m.admin_libraries_files_word()}</span>
				</Button>

				<Button
					variant="outline"
					size="sm-comfortable"
					onClick={() => onEdit(lib)}
					title={m.admin_libraries_edit_library()}
					aria-label={m.admin_libraries_edit_named({ name: lib.name })}
				>
					<Pencil className="text-muted-foreground size-3.5" />
					<span className="hidden sm:inline">{m.common_edit()}</span>
				</Button>

				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button variant="ghost" size="icon" aria-label={m.plugins_bugs_more_options()}>
								<MoreVertical className="text-muted-foreground size-4" />
							</Button>
						}
					/>
					<DropdownMenuContent align="end" className="w-52">
						<DropdownMenuGroup>
							<DropdownMenuLabel>{lib.name}</DropdownMenuLabel>
							<DropdownMenuSeparator />
						</DropdownMenuGroup>
						<DropdownMenuGroup>
							<DropdownMenuItem onClick={() => onScan(lib.id)}>
								<RefreshCw className="text-primary size-3.5" />
								<span>{m.admin_libraries_scan_library()}</span>
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onEdit(lib)}>
								<Pencil className="text-muted-foreground size-3.5" />
								<span>{m.admin_libraries_edit_configuration()}</span>
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => {
									detach(handleCopyId());
								}}
							>
								<Copy className="text-muted-foreground size-3.5" />
								<span>{m.common_copy_id()}</span>
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onCheckErrors(lib.paths.map((p) => p.path))}>
								<ScanSearch className="text-primary size-3.5" />
								<span>{m.admin_libraries_check_error()}</span>
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onShowIgnoredAssets(lib.id)}>
								<AlertTriangle className="text-muted-foreground size-3.5" />
								<span>{m.admin_libraries_skipped_assets()}</span>
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onShowScanFindings(lib.id)}>
								<FileWarning className="text-muted-foreground size-3.5" />
								<span>{m.admin_libraries_needs_attention()}</span>
							</DropdownMenuItem>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuItem onClick={onDelete} variant="destructive">
								<Trash2 className="size-3.5" />
								<span>{m.admin_libraries_delete_library()}</span>
							</DropdownMenuItem>
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
		</CardHeader>
	);
}
