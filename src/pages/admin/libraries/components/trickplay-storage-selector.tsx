import type { TrickplayStorageMode } from "@reelvault/sdk";
import { Film } from "lucide-react";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";

interface TrickplayStorageSelectorProps {
	value: TrickplayStorageMode | null;
	onChange: (mode: TrickplayStorageMode | null) => void;
}

/** Chooses where preview sprites are written; null keeps the server-wide default. */
export function TrickplayStorageSelector({ value, onChange }: TrickplayStorageSelectorProps) {
	const current = value ?? "default";

	return (
		<div className="flex flex-col gap-1.5">
			<div className="text-muted-foreground flex items-center gap-1.5 text-xs">
				<Film className="size-3.5" />
				<span>{m.admin_libraries_trickplay_label()}</span>
			</div>
			<Select
				value={current}
				onValueChange={(next) => {
					if (next === "global" || next === "sidecar") onChange(next);
					else onChange(null);
				}}
			>
				<SelectTrigger density="compact" aria-label={m.admin_libraries_trickplay_label()} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent className="w-[calc(100vw-4rem)] sm:w-120">
					<SelectGroup>
						<SelectItem value="default" label={m.admin_libraries_default_server_mode()}>
							<div className="flex flex-col py-0.5">
								<span className="text-foreground text-xs font-medium">{m.admin_libraries_default_server_mode()}</span>
								<span className="text-muted-foreground text-xs">{m.admin_libraries_use_global_config()}</span>
							</div>
						</SelectItem>
						<SelectItem value="global" label={m.admin_libraries_trickplay_global()}>
							<div className="flex flex-col py-0.5">
								<span className="text-foreground text-xs font-medium">{m.admin_libraries_trickplay_global()}</span>
								<span className="text-muted-foreground text-xs">{m.admin_libraries_trickplay_note()}</span>
							</div>
						</SelectItem>
						<SelectItem value="sidecar" label={m.admin_libraries_trickplay_sidecar()}>
							<div className="flex flex-col py-0.5">
								<span className="text-foreground text-xs font-medium">{m.admin_libraries_trickplay_sidecar()}</span>
								<span className="text-muted-foreground text-xs">{m.admin_libraries_trickplay_note()}</span>
							</div>
						</SelectItem>
					</SelectGroup>
				</SelectContent>
			</Select>
		</div>
	);
}
