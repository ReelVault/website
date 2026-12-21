import { cn } from "cn";
import { Check, Heart, Plus } from "lucide-react";

import { useWatchlistToggle } from "@/client/hooks/use-watchlist";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

/**
 * The one watchlist action: labeled heart on details, compact plus/check in
 * hero cards. Mutation and toast live here so every entry point behaves alike.
 */
export function WatchlistButton({
	metadataId,
	isOnWatchlist,
	appearance = "labeled",
	className,
	disabled = false,
}: {
	metadataId: string;
	isOnWatchlist: boolean;
	appearance?: "labeled" | "icon";
	className?: string;
	disabled?: boolean;
}) {
	const watchlistToggle = useWatchlistToggle();
	const label = isOnWatchlist ? m.components_remove_from_list() : m.components_add_to_list();

	const handleClick = () => {
		detach(
			(async () => {
				await watchlistToggle.mutateAsync({ metadataId, inWatchlist: isOnWatchlist });
				toast.success(isOnWatchlist ? m.components_metadata_card_removed_from_list() : m.components_metadata_card_added_to_list());
			})(),
		);
	};

	if (appearance === "icon") {
		return (
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							type="button"
							variant={isOnWatchlist ? "primary-outline" : "outline"}
							size="icon-lg"
							disabled={disabled || watchlistToggle.isPending}
							onClick={handleClick}
							aria-pressed={isOnWatchlist}
							aria-label={label}
							className={className}
						/>
					}
				>
					{watchlistToggle.isPending && <Spinner aria-hidden="true" />}
					{!watchlistToggle.isPending && isOnWatchlist && <Check className="size-5" aria-hidden="true" />}
					{!(watchlistToggle.isPending || isOnWatchlist) && <Plus className="size-5" aria-hidden="true" />}
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
		);
	}

	return (
		<Button
			title={m.web_my_list_button()}
			aria-label={label}
			aria-pressed={isOnWatchlist}
			disabled={disabled || watchlistToggle.isPending}
			onClick={handleClick}
			variant="outline"
			size={isOnWatchlist ? "icon-lg" : "lg"}
			className={className}
		>
			<Heart
				aria-hidden="true"
				className={cn("size-4", {
					"fill-primary text-primary": isOnWatchlist,
				})}
			/>
			{!isOnWatchlist && <>{label}</>}
		</Button>
	);
}
