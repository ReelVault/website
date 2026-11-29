import { cn } from "cn";
import { Heart, ThumbsDown, ThumbsUp } from "lucide-react";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { useRatingScale } from "@/client/hooks/use-rating-scale";
import { useUserRatingMutations } from "@/client/hooks/use-user-rating";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import {
	formatRatingValue,
	legacyRatingValue,
	ratingScaleMax,
	ratingScaleSteps,
	ratingValueForStep,
	ratingValueToBucket,
	stepForRatingValue,
} from "@/utils/rating-scale";

// Thumbs down / thumbs up / heart are the like scale's vocabulary; numeric
// scales show the same exact 0–10 value as numbered buttons.
const LIKE_OPTIONS = [
	{ value: 0, label: () => m.web_dislike_it(), icon: ThumbsDown },
	{ value: 5, label: () => m.web_like_it(), icon: ThumbsUp },
	{ value: 10, label: () => m.web_really_like_it(), icon: Heart },
] as const;

function ratingButtonVariant(isActive: boolean) {
	return isActive ? "default" : "outline";
}

export function DetailsUserRating({ metadataId }: { metadataId: string }) {
	// The rating comes from the details-view composite — no separate query.
	const { data, isLoading } = useDetailsView(metadataId);
	const scale = useRatingScale();
	const ratingValue = data?.userState.ratingValue ?? legacyRatingValue(data?.userState.rating ?? null);
	const { isSaving, rate, removeRating } = useUserRatingMutations(metadataId);
	const activeLikeValue = ratingValue === null ? null : ([0, 5, 10][ratingValueToBucket(ratingValue)] ?? null);

	const handleRate = (value: number) => {
		const selection = { ratingValue: value, rating: ratingValueToBucket(value) };
		if (value === (scale === "like" ? activeLikeValue : ratingValue)) detach(removeRating());
		else detach(rate(selection));
	};

	const activeStep = stepForRatingValue(scale, ratingValue);

	return (
		<div
			className="border-border/60 bg-card/40 inline-flex flex-row items-center gap-3 rounded-xl border px-3.5 py-2 shadow-xs"
			aria-live="polite"
		>
			<span className="text-muted-foreground text-xs font-semibold">{m.web_your_rating_label()}</span>

			<fieldset className="flex items-center gap-1.5" disabled={isLoading || isSaving}>
				<legend className="sr-only">{m.web_select_rating()}</legend>
				{scale === "like"
					? LIKE_OPTIONS.map((option) => {
							const Icon = option.icon;

							return (
								<Tooltip key={`user-rating-${option.value}`}>
									<TooltipTrigger
										aria-label={option.label()}
										aria-pressed={activeLikeValue === option.value}
										onClick={() => handleRate(option.value)}
										render={<Button type="button" variant={ratingButtonVariant(activeLikeValue === option.value)} size="icon-sm" />}
									>
										<Icon className={cn("size-4", activeLikeValue === option.value && "fill-current")} aria-hidden="true" />
									</TooltipTrigger>
									<TooltipContent>{option.label()}</TooltipContent>
								</Tooltip>
							);
						})
					: ratingScaleSteps(scale).map((step) => {
							const value = ratingValueForStep(scale, step);
							const label = m.web_rate_value({ value: step, max: ratingScaleMax(scale) });

							return (
								<Button
									key={`user-rating-${step}`}
									type="button"
									variant={ratingButtonVariant(activeStep === step)}
									size="icon-sm"
									aria-label={label}
									aria-pressed={activeStep === step}
									onClick={() => handleRate(value)}
								>
									{step}
								</Button>
							);
						})}
			</fieldset>

			{ratingValue !== null && (
				<span className="text-muted-foreground text-xs tabular-nums">
					{formatRatingValue(scale === "like" ? activeLikeValue : ratingValue, scale)}
				</span>
			)}

			{ratingValue !== null && (
				<AsyncButton
					type="button"
					variant="ghost"
					size="xs"
					isPending={isSaving}
					pendingLabel={m.common_removing()}
					onClick={() => {
						detach(removeRating());
					}}
					className="text-muted-foreground hover:text-destructive text-xs max-sm:min-h-10 max-sm:px-3"
				>
					{m.common_delete()}
				</AsyncButton>
			)}
		</div>
	);
}
