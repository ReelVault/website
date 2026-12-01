import type { TrickplayStorageMode } from "@reelvault/sdk";
import { Captions } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";

interface SubtitleStorageSelectorProps {
	value: TrickplayStorageMode | null;
	onChange: (mode: TrickplayStorageMode | null) => void;
}

/** Chooses where extracted WebVTT files are written; null keeps the server-wide default. */
export function SubtitleStorageSelector({ value, onChange }: SubtitleStorageSelectorProps) {
	const current = value ?? "default";

	return (
		<div className="flex flex-col gap-1.5">
			<div className="text-muted-foreground flex items-center gap-1.5 text-xs">
				<Captions className="size-3.5" />
				<span>{m.admin_libraries_subtitle_storage()}</span>
			</div>
			<Select
				value={current}
				onValueChange={(next) => {
					if (next === "global" || next === "sidecar") onChange(next);
					else onChange(null);
				}}
			>
				<SelectTrigger density="compact" aria-label={m.admin_libraries_subtitle_storage()} className="w-full">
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
		</div>
	);
}
