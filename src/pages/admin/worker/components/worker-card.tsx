import { cn } from "cn";
import type { ReactNode } from "react";

/** Shared shell for worker task, operation and queue tiles; `active` owns the highlight ring. */
export function WorkerCard({
	active = false,
	dense = false,
	className,
	children,
}: {
	active?: boolean;
	dense?: boolean;
	className?: string;
	children: ReactNode;
}) {
	return (
		<article
			className={cn(
				"group relative rounded-xl border transition-[border-color,background-color,color,box-shadow] duration-200",
				dense ? "p-3.5" : "p-4",
				active
					? "border-primary/40 bg-primary/3 ring-primary/20 shadow-xs ring-1"
					: "border-border/50 bg-card/40 hover:border-border/80 hover:bg-card/70",
				className,
			)}
		>
			{children}
		</article>
	);
}
