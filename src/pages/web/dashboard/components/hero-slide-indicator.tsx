import { cn } from "cn";

/**
 * One hero slide marker. While the slide is active the inner fill animates from
 * empty to full over the rotation delay; `resetKey` remounts it after a manual
 * jump or a visibility change so the countdown always starts at zero.
 */
export function HeroSlideIndicator({
	active,
	autoRotate,
	orientation,
	durationMs,
	resetKey,
}: {
	active: boolean;
	autoRotate: boolean;
	orientation: "vertical" | "horizontal";
	durationMs: number;
	resetKey: string;
}) {
	const vertical = orientation === "vertical";

	return (
		<span
			aria-hidden="true"
			className={cn(
				"relative overflow-hidden rounded-full transition-[background-color,box-shadow] duration-300",
				vertical ? "h-12 w-2" : "h-1.5 w-8",
				active ? "bg-primary/15 ring-primary/70 ring-1" : "bg-muted-foreground/15",
			)}
		>
			{active && autoRotate && (
				<span
					key={resetKey}
					className={cn("bg-primary absolute inset-0", vertical ? "hero-slide-fill-y" : "hero-slide-fill-x")}
					style={{ animationDuration: `${durationMs}ms` }}
				/>
			)}
			{active && !autoRotate && <span className="bg-primary absolute inset-0" />}
		</span>
	);
}
