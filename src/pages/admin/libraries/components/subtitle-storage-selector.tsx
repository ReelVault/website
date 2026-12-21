import type { TrickplayStorageMode } from "@reelvault/sdk";
import { Captions } from "lucide-react";

import { m } from "@/paraglide/messages";

import { LibraryModeSelect } from "./library-mode-select";

interface SubtitleStorageSelectorProps {
	value: TrickplayStorageMode | null;
	onChange: (mode: TrickplayStorageMode | null) => void;
}

/** Chooses where extracted WebVTT files are written; null keeps the server-wide default. */
export function SubtitleStorageSelector({ value, onChange }: SubtitleStorageSelectorProps) {
	return (
		<LibraryModeSelect
			label={m.admin_libraries_subtitle_storage()}
			icon={Captions}
			value={value ?? "default"}
			onChange={(next) => {
				if (next === "global" || next === "sidecar") onChange(next);
				else onChange(null);
			}}
			options={[
				{ value: "default", label: m.admin_libraries_default_server_mode() },
				{ value: "global", label: m.admin_libraries_subtitle_global() },
				{ value: "sidecar", label: m.admin_libraries_subtitle_sidecar() },
			]}
		/>
	);
}
