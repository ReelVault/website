import { cn } from "cn";
import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

import {
	adjustAudioDelay,
	applicableAudioDelay,
	AUDIO_DELAY_DEFAULT,
	AUDIO_DELAY_MAX,
	AUDIO_DELAY_MIN,
	AUDIO_DELAY_STEP,
	formatAudioDelay,
} from "../utils/player-audio-delay";

const STEP_LABEL = AUDIO_DELAY_STEP.toFixed(1);

export function AudioDelayControl({
	value,
	onChange,
	className,
}: {
	value: number;
	onChange: (value: number) => void;
	className?: string;
}) {
	const formatted = formatAudioDelay(value);
	const valueLabel = m.player_audio_delay_value({ seconds: formatted });
	const fillPercent = ((value - AUDIO_DELAY_MIN) / (AUDIO_DELAY_MAX - AUDIO_DELAY_MIN)) * 100;

	return (
		<div className={cn("flex flex-col gap-2", className)} data-audio-delay-control>
			<div className="flex items-center justify-between gap-2">
				<span className="text-foreground font-mono text-sm font-semibold" data-audio-delay-value>
					{valueLabel}
				</span>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					aria-label={m.player_audio_delay_reset()}
					disabled={value === AUDIO_DELAY_DEFAULT}
					onClick={() => onChange(AUDIO_DELAY_DEFAULT)}
				>
					<RotateCcw className="size-3" aria-hidden="true" />
					{m.player_audio_delay_reset()}
				</Button>
			</div>
			<div className="relative flex h-8 items-center">
				<div className="bg-foreground/30 relative z-0 h-1.25 w-full rounded-sm">
					<div className="bg-primary absolute inset-y-0 left-0 rounded-sm" style={{ width: `${fillPercent}%` }} />
				</div>
				<input
					type="range"
					min={AUDIO_DELAY_MIN}
					max={AUDIO_DELAY_MAX}
					step={AUDIO_DELAY_STEP}
					value={value}
					aria-label={m.player_audio_delay_slider()}
					aria-valuenow={value}
					aria-valuetext={valueLabel}
					className="focus-visible:ring-primary [&::-moz-range-thumb]:bg-foreground [&::-webkit-slider-thumb]:border-border [&::-webkit-slider-thumb]:bg-foreground absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none bg-transparent focus-visible:ring-2 focus-visible:outline-none"
					onChange={(event) => onChange(Number(event.target.value))}
				/>
			</div>
			<div className="flex items-center justify-between gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					aria-label={m.player_audio_delay_decrease({ seconds: STEP_LABEL })}
					onClick={() => onChange(adjustAudioDelay(value, -AUDIO_DELAY_STEP))}
				>
					{m.player_audio_delay_decrease({ seconds: STEP_LABEL })}
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					aria-label={m.player_audio_delay_increase({ seconds: STEP_LABEL })}
					onClick={() => onChange(adjustAudioDelay(value, AUDIO_DELAY_STEP))}
				>
					{m.player_audio_delay_increase({ seconds: STEP_LABEL })}
				</Button>
			</div>
			{applicableAudioDelay(value) !== value && <p className="text-muted-foreground text-xs">{m.player_audio_delay_negative_note()}</p>}
		</div>
	);
}
