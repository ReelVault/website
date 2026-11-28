import { cn } from "cn";
import { Heart, ThumbsDown, ThumbsUp } from "lucide-react";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { useUserRatingMutations } from "@/client/hooks/use-user-rating";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

// Thumbs down / thumbs up / heart, the rating vocabulary of streaming services. Labels are
// getters so they follow a locale switch instead of freezing at import time.
const RATING_OPTIONS = [
	{
		value: 0,
		label: () => m.web_dislike_it(),
		icon: ThumbsDown,
	},
	{
		value: 1,
		label: () => m.web_like_it(),
		icon: ThumbsUp,
	},
	{
		value: 2,
		label: () => m.web_really_like_it(),
		icon: Heart,
	},
] as const;

// The picked option is filled and highlighted in the brand colour; the icon alone says which one it is.
function ratingButtonVariant(isActive: boolean) {
	return isActive ? "default" : "outline";
}

export function DetailsUserRating({ metadataId }: { metadataId: string }) {
	// The rating comes from the details-view composite — no separate query.
	const { data, isLoading } = useDetailsView(metadataId);
	const rating = data?.userState.rating ?? null;
	const { isSaving, rate, removeRating } = useUserRatingMutations(metadataId);

	const handleRate = (value: number) => {
		if (value === rating) detach(removeRating());
		else detach(rate(value));
	};

	return (
		<div
			className="border-border/60 bg-card/40 inline-flex flex-row items-center gap-3 rounded-xl border px-3.5 py-2 shadow-xs"
			aria-live="polite"
		>
			<span className="text-muted-foreground text-xs font-semibold">{m.web_your_rating_label()}</span>

			<fieldset className="flex items-center gap-1.5" disabled={isLoading || isSaving}>
				<legend className="sr-only">{m.web_select_rating()}</legend>
				{RATING_OPTIONS.map((opt) => {
					const Icon = opt.icon;
					const isActive = rating === opt.value;

					return (
						<Tooltip key={`user-rating-${opt.value}`}>
							<TooltipTrigger
								aria-label={opt.label()}
								aria-pressed={isActive}
								onClick={() => handleRate(opt.value)}
								render={<Button type="button" variant={ratingButtonVariant(isActive)} size="icon-sm" />}
							>
								<Icon className={cn("size-4", isActive && "fill-current")} aria-hidden="true" />
							</TooltipTrigger>
							<TooltipContent>{opt.label()}</TooltipContent>
						</Tooltip>
					);
				})}
			</fieldset>

			{rating !== null && (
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
