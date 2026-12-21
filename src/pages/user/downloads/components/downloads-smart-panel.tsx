import { useState } from "react";

import { SmartDownloadsSection } from "@/components/smart-downloads-section";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";

/** Picks one series from the server page; the plan itself is rendered by the shared section. */
export function DownloadsSmartPanel({ series }: { series: ReadonlyArray<{ id: string; title: string }> }) {
	const [chosenId, setChosenId] = useState("");
	const active = series.find((item) => item.id === chosenId) ?? series[0];
	if (!active) return null;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-1.5">
				<span className="text-muted-foreground text-xs font-semibold">{m.user_downloads_smart_series()}</span>
				<Select value={active.id} onValueChange={(value) => setChosenId(value ?? "")}>
					<SelectTrigger aria-label={m.user_downloads_smart_series()} density="compact" className="w-full sm:w-80">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{series.map((item) => (
							<SelectItem key={item.id} value={item.id}>
								{item.title}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			<SmartDownloadsSection metadataId={active.id} />
		</div>
	);
}
