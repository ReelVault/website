import { cn } from "cn";
import { m } from "@/paraglide/messages";
import { SLIDE_KEYS } from "./wrapped-constants";

interface WrappedProgressBarProps {
	slideIndex: number;
	onSelectSlide: (index: number) => void;
}

export function WrappedProgressBar({ slideIndex, onSelectSlide }: WrappedProgressBarProps) {
	return (
		<div className="border-border/40 bg-card/60 relative z-20 flex gap-2 border-b px-6 pt-3 pb-1">
			{SLIDE_KEYS.map((key, i) => (
				<button
					type="button"
					key={key}
					onClick={() => onSelectSlide(i)}
					className="group focus-visible:ring-ring flex h-6 flex-1 cursor-pointer items-center rounded-full outline-none focus-visible:ring-3"
					aria-label={m.user_go_to_slide({ i1: i + 1 })}
					aria-current={slideIndex === i ? "step" : undefined}
				>
					<span className="bg-muted-foreground/20 block h-2 w-full origin-center overflow-hidden rounded-full transition-transform group-hover:scale-y-150">
						<span
							className={cn("block h-full transition-[width] duration-300", {
								"bg-primary shadow-primary w-full shadow-sm": slideIndex === i,
								"bg-primary/60 w-full": slideIndex > i,
								"w-0": slideIndex < i,
							})}
						/>
					</span>
				</button>
			))}
		</div>
	);
}
