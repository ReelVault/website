import { cn } from "cn";
import { useWatchStatus } from "@/client/hooks/use-watch-status";
import { watchedPercent } from "../utils/hero-progress";

/**
 * One hero slide marker that doubles as a watch-progress bar: the green part is
 * what the profile has already watched, the empty track is what is left.
 */
export function HeroProgressIndicator({
	metadataId,
	active,
	orientation,
}: {
	metadataId: string;
	active: boolean;
	orientation: "vertical" | "horizontal";
}) {
	const watchStatus = useWatchStatus(metadataId);
	const percent = watchedPercent(watchStatus);

	return (
		<span
			aria-hidden="true"
			className={cn(
				"relative overflow-hidden rounded-full transition-[background-color,box-shadow] duration-300",
				orientation === "vertical" ? "h-12 w-2" : "h-1.5 w-8",
				active ? "bg-primary/15 ring-primary/70 ring-1" : "bg-muted-foreground/15",
			)}
		>
			<span
				className={cn(
					"bg-primary absolute rounded-full transition-[height,width] duration-500 ease-out",
					orientation === "vertical" ? "inset-x-0 bottom-0" : "inset-y-0 left-0",
				)}
				style={orientation === "vertical" ? { height: `${percent}%` } : { width: `${percent}%` }}
			/>
		</span>
	);
}
