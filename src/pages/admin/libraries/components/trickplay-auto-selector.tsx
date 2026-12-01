import { Sparkles } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";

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
		<div className="flex flex-col gap-1.5">
			<div className="text-muted-foreground flex items-center gap-1.5 text-xs">
				<Sparkles className="size-3.5" />
				<span>{m.admin_libraries_trickplay_auto()}</span>
			</div>
			<Select
				value={current}
				onValueChange={(next) => {
					if (next === "on") onChange(true);
					else if (next === "off") onChange(false);
					else onChange(null);
				}}
			>
				<SelectTrigger density="compact" aria-label={m.admin_libraries_trickplay_auto()} className="w-full">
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
		</div>
	);
}
