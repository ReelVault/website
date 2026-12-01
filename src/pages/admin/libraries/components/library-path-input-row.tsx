import type { LibraryPathHealth } from "@reelvault/sdk";
import { CircleAlert, FolderOpen, HardDrive, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";
import type { PathField } from "./library-constants";
import { STORAGE_MODE_LABELS, TRICKPLAY_STORAGE_LABELS } from "./library-constants";
import { LibraryPathHealthBadge } from "./library-health-indicator";

interface LibraryPathInputRowProps {
	path: PathField;
	index: number;
	idPrefix: string;
	canRemove: boolean;
	showValidation?: boolean;
	health?: LibraryPathHealth;
	onUpdate: (index: number, update: Partial<Omit<PathField, "id">>) => void;
	onRemove: (index: number) => void;
	onOpenPicker: (index: number) => void;
}

/** One source path: value, folder picker, storage mode and status on a single compact line. */
export function LibraryPathInputRow({
	path,
	index,
	idPrefix,
	canRemove,
	showValidation = false,
	health,
	onUpdate,
	onRemove,
	onOpenPicker,
}: LibraryPathInputRowProps) {
	const currentMode = path.metadataStorageMode ?? "default";
	const currentTrickplayMode = path.trickplayStorageMode ?? "default";
	let currentAuto = "default";
	if (path.trickplayAutoOnRefresh === true) currentAuto = "on";
	else if (path.trickplayAutoOnRefresh === false) currentAuto = "off";
	const currentSubtitleMode = path.subtitleStorageMode ?? "default";
	const isEmpty = path.value.trim() === "" && showValidation;

	return (
		<div className="border-border/70 bg-muted/20 flex flex-col gap-2 rounded-lg border p-2.5 sm:flex-row sm:items-center">
			<div className="flex min-w-0 flex-1 items-center gap-2">
				<span className="text-muted-foreground w-4 shrink-0 text-center text-xs font-medium tabular-nums" aria-hidden="true">
					{index + 1}
				</span>
				<Input
					id={`${idPrefix}-path-${index}`}
					name={`library-path-${index}`}
					autoComplete="off"
					aria-invalid={isEmpty}
					aria-label={m.admin_libraries_directory_path_label({ index: index + 1 })}
					required
					value={path.value}
					onChange={(e) => onUpdate(index, { value: e.target.value })}
					placeholder={m.admin_libraries_path_placeholder()}
					font="mono"
					density="compact"
					className="min-w-0 flex-1"
				/>
				{isEmpty && <CircleAlert className="text-destructive size-4 shrink-0" aria-hidden="true" />}
				<Button
					type="button"
					variant="secondary"
					size="icon-sm"
					onClick={() => onOpenPicker(index)}
					title={m.admin_libraries_browse_server_folders()}
					aria-label={m.admin_libraries_browse_server_folders()}
					className="shrink-0"
				>
					<FolderOpen className="text-primary size-4" />
				</Button>
			</div>

			<div className="flex items-center gap-2 sm:w-144">
				<HardDrive className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
				<Select
					value={currentMode}
					onValueChange={(value) => {
						if (value === "database" || value === "sidecar" || value === "database_and_sidecar") {
							onUpdate(index, { metadataStorageMode: value });
						} else {
							onUpdate(index, { metadataStorageMode: undefined });
						}
					}}
				>
					<SelectTrigger
						density="compact"
						aria-label={m.admin_libraries_metadata_mode_aria({ index: index + 1 })}
						className="min-w-0 flex-1"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="w-[calc(100vw-4rem)] sm:w-120">
						<SelectGroup>
							<SelectItem value="default" label={STORAGE_MODE_LABELS.default}>
								<div className="flex flex-col py-0.5">
									<span className="text-foreground text-xs font-medium">{m.admin_libraries_default_server_mode()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_libraries_use_global_config()}</span>
								</div>
							</SelectItem>
							<SelectItem value="database" label={STORAGE_MODE_LABELS.database}>
								<div className="flex flex-col py-0.5">
									<span className="text-foreground text-xs font-medium">{m.admin_libraries_mode_database()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_libraries_db_storage_note()}</span>
								</div>
							</SelectItem>
							<SelectItem value="sidecar" label={STORAGE_MODE_LABELS.sidecar}>
								<div className="flex flex-col py-0.5">
									<span className="text-foreground text-xs font-medium">{m.admin_libraries_sidecar_mode_label()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_libraries_write_nfo_thumbnails()}</span>
								</div>
							</SelectItem>
							<SelectItem value="database_and_sidecar" label={STORAGE_MODE_LABELS.database_and_sidecar}>
								<div className="flex flex-col py-0.5">
									<span className="text-foreground text-xs font-medium">{m.admin_libraries_both_mode_label()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_libraries_dual_metadata_sync()}</span>
								</div>
							</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
				<Select
					value={currentTrickplayMode}
					onValueChange={(value) => {
						if (value === "global" || value === "sidecar") onUpdate(index, { trickplayStorageMode: value });
						else onUpdate(index, { trickplayStorageMode: undefined });
					}}
				>
					<SelectTrigger
						density="compact"
						aria-label={m.admin_libraries_trickplay_storage_aria({ index: index + 1 })}
						className="min-w-0 flex-1"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="w-[calc(100vw-4rem)] sm:w-120">
						<SelectGroup>
							<SelectItem value="default" label={TRICKPLAY_STORAGE_LABELS.default}>
								{m.admin_libraries_default_server_mode()}
							</SelectItem>
							<SelectItem value="global" label={TRICKPLAY_STORAGE_LABELS.global}>
								{m.admin_libraries_trickplay_global()}
							</SelectItem>
							<SelectItem value="sidecar" label={TRICKPLAY_STORAGE_LABELS.sidecar}>
								{m.admin_libraries_trickplay_sidecar()}
							</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
				<Select
					value={currentAuto}
					onValueChange={(value) => {
						if (value === "on") onUpdate(index, { trickplayAutoOnRefresh: true });
						else if (value === "off") onUpdate(index, { trickplayAutoOnRefresh: false });
						else onUpdate(index, { trickplayAutoOnRefresh: undefined });
					}}
				>
					<SelectTrigger
						density="compact"
						aria-label={m.admin_libraries_trickplay_auto_aria({ index: index + 1 })}
						className="min-w-0 flex-1"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="w-[calc(100vw-4rem)] sm:w-120">
						<SelectGroup>
							<SelectItem value="default" label={m.admin_libraries_trickplay_auto_default()}>
								{m.admin_libraries_trickplay_auto_default()}
							</SelectItem>
							<SelectItem value="on" label={m.admin_libraries_trickplay_auto_enabled()}>
								{m.admin_libraries_trickplay_auto_enabled()}
							</SelectItem>
							<SelectItem value="off" label={m.admin_libraries_trickplay_auto_disabled()}>
								{m.admin_libraries_trickplay_auto_disabled()}
							</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
				<Select
					value={currentSubtitleMode}
					onValueChange={(value) => {
						if (value === "global" || value === "sidecar") onUpdate(index, { subtitleStorageMode: value });
						else onUpdate(index, { subtitleStorageMode: undefined });
					}}
				>
					<SelectTrigger
						density="compact"
						aria-label={m.admin_libraries_subtitle_storage_aria({ index: index + 1 })}
						className="min-w-0 flex-1"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="w-[calc(100vw-4rem)] sm:w-120">
						<SelectGroup>
							<SelectItem value="default" label={m.admin_libraries_default_server_mode()}>
								{m.admin_libraries_default_server_mode()}
							</SelectItem>
							<SelectItem value="global" label={m.admin_libraries_subtitle_global()}>
								{m.admin_libraries_subtitle_global()}
							</SelectItem>
							<SelectItem value="sidecar" label={m.admin_libraries_subtitle_sidecar()}>
								{m.admin_libraries_subtitle_sidecar()}
							</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
				{health !== undefined && <LibraryPathHealthBadge health={health} />}
				{canRemove && (
					<Button
						type="button"
						variant="destructive-ghost"
						size="icon-sm"
						onClick={() => onRemove(index)}
						title={m.common_delete()}
						aria-label={m.admin_libraries_remove_path({ index: index + 1 })}
						className="shrink-0"
					>
						<Trash2 className="size-3.5" />
					</Button>
				)}
			</div>
		</div>
	);
}
