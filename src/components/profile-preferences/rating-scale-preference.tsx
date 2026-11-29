import { RotateCcw } from "lucide-react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useRatingScale } from "@/client/hooks/use-rating-scale";
import { PreferenceSelect } from "@/components/preference-controls";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { DEFAULT_RATING_SCALE, RATING_SCALES, resetRatingScale, setRatingScale } from "@/utils/rating-scale";

const SCALE_LABELS = {
	like: () => m.web_rating_scale_like(),
	five: () => m.web_rating_scale_five(),
	ten: () => m.web_rating_scale_ten(),
} as const;

/** Display scale for user ratings; the exact 0–10 value written to the server never changes. */
export function RatingScalePreference() {
	const { profile } = useCurrentUser();
	const scale = useRatingScale();

	if (!profile) return null;

	return (
		<div className="flex flex-col gap-3">
			<PreferenceSelect
				label={m.web_rating_scale_label()}
				description={m.web_rating_scale_hint()}
				value={scale}
				onChange={(value) => {
					const picked = RATING_SCALES.find((candidate) => candidate === value);
					if (picked) setRatingScale(profile.id, picked);
				}}
				options={RATING_SCALES.map((option) => [option, SCALE_LABELS[option]()])}
			/>
			<div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={scale === DEFAULT_RATING_SCALE}
					onClick={() => resetRatingScale(profile.id)}
				>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					{m.web_rating_scale_reset()}
				</Button>
			</div>
		</div>
	);
}
