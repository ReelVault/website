import { Sparkles } from "lucide-react";

import { m } from "@/paraglide/messages";

import { LibraryModeSelect } from "./library-mode-select";

interface TrickplayAutoSelectorProps {
	value: boolean | null;
	onChange: (enabled: boolean | null) => void;
}

/** Chooses whether ingest queues previews for this library; null keeps the server-wide default. */
export function TrickplayAutoSelector({ value, onChange }: TrickplayAutoSelectorProps) {
	let current = "default";
	if (value === true) current = "on";
	else if (value === false) current = "off";

	return (
		<LibraryModeSelect
			label={m.admin_libraries_trickplay_auto()}
			icon={Sparkles}
			value={current}
			onChange={(next) => {
				if (next === "on") onChange(true);
				else if (next === "off") onChange(false);
				else onChange(null);
			}}
			options={[
				{ value: "default", label: m.admin_libraries_trickplay_auto_default() },
				{ value: "on", label: m.admin_libraries_trickplay_auto_enabled() },
				{ value: "off", label: m.admin_libraries_trickplay_auto_disabled() },
			]}
		/>
	);
}
