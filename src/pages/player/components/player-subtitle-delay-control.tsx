import { cn } from "cn";
import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { useSubtitleDelay } from "@/client/hooks/use-subtitle-delay";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

import {
	buildSubtitleDelayRequest,
	formatSubtitleDelaySeconds,
	SUBTITLE_DELAY_STEP_MS,
	type SubtitleDelayScope,
} from "../utils/player-subtitle-delay";

/** Edits the profile's saved subtitle shift. The server value stays authoritative; writes are optimistic. */
export function SubtitleDelayControl({
	mediaFileId,
	metadataId,
	effectiveDelayMs,
	className,
}: {
	mediaFileId: string;
	metadataId?: string | null;
	effectiveDelayMs?: number | undefined;
	className?: string;
}) {
	const [scope, setScope] = useState<SubtitleDelayScope>("file");
	const { fileDelayMs, seriesDelayMs, isSaving, save } = useSubtitleDelay(mediaFileId, metadataId);
	const currentMs = scope === "series" ? (seriesDelayMs ?? 0) : (fileDelayMs ?? effectiveDelayMs ?? 0);
	const targetId = scope === "series" ? metadataId : mediaFileId;
	const fallbackMs = scope === "file" ? (seriesDelayMs ?? 0) : (fileDelayMs ?? 0);
	const valueLabel = m.player_subtitle_delay_value({ seconds: formatSubtitleDelaySeconds(currentMs), milliseconds: String(currentMs) });

	const step = (deltaMs: number) => {
		if (!targetId) return;

		save(buildSubtitleDelayRequest({ scope, id: targetId }, currentMs + deltaMs), fallbackMs);
	};
	const reset = () => {
		if (!targetId) return;

		save(buildSubtitleDelayRequest({ scope, id: targetId }, null), fallbackMs);
	};

	return (
		<div className={cn("flex flex-col gap-2", className)} data-subtitle-delay-control aria-busy={isSaving}>
			<div className="flex items-center justify-between gap-2">
				<span className="text-foreground font-mono text-sm font-semibold" data-subtitle-delay-value>
					{valueLabel}
				</span>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					aria-label={m.player_subtitle_delay_reset()}
					disabled={currentMs === 0 || !targetId}
					onClick={reset}
				>
					<RotateCcw className="size-3" aria-hidden="true" />
					{m.player_subtitle_delay_reset()}
				</Button>
			</div>
			{metadataId && (
				<fieldset className="flex gap-2">
					<legend className="sr-only">{m.player_subtitle_delay_scope_label()}</legend>
					<Button
						type="button"
						size="sm"
						variant={scope === "file" ? "default" : "outline"}
						aria-pressed={scope === "file"}
						onClick={() => setScope("file")}
					>
						{m.player_subtitle_delay_scope_file()}
					</Button>
					<Button
						type="button"
						size="sm"
						variant={scope === "series" ? "default" : "outline"}
						aria-pressed={scope === "series"}
						onClick={() => setScope("series")}
					>
						{m.player_subtitle_delay_scope_series()}
					</Button>
				</fieldset>
			)}
			<div className="flex items-center justify-between gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					aria-label={m.player_subtitle_delay_decrease()}
					disabled={!targetId}
					onClick={() => step(-SUBTITLE_DELAY_STEP_MS)}
				>
					{m.player_subtitle_delay_decrease()}
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					aria-label={m.player_subtitle_delay_increase()}
					disabled={!targetId}
					onClick={() => step(SUBTITLE_DELAY_STEP_MS)}
				>
					{m.player_subtitle_delay_increase()}
				</Button>
			</div>
		</div>
	);
}
