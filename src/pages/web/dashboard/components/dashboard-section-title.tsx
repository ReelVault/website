import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { DecorAnchor } from "@/components/decor/decor-anchor";

/**
 * Dashboard shelf title: a small category line, then a bold two-line uppercase title whose
 * second line is in the brand colour. Sized to sit above a poster row, not to dominate it.
 */
export default function DashboardSectionTitle({
	icon: Icon,
	category,
	title,
	subtitle,
	size = "default",
	children,
}: {
	icon: LucideIcon;
	category: string;
	title: string;
	subtitle: string;
	/** `compact` keeps the same rhythm for secondary shelves without dominating them. */
	size?: "default" | "compact";
	/** Action aligned to the title's baseline, e.g. "See all". */
	children?: ReactNode;
}) {
	return (
		<div className="flex items-end justify-between">
			<header className="relative flex min-w-0 flex-col gap-2">
				<DecorAnchor name="section-heading" />
				<p className="cinema-kicker">
					<Icon className="size-4" aria-hidden="true" />
					{category}
				</p>
				<h2
					aria-label={`${title} ${subtitle}`}
					className={cn(
						"font-heading text-foreground flex gap-1 leading-[0.95] font-black tracking-tight uppercase",
						size === "compact" ? "text-3xl sm:text-4xl lg:text-5xl" : "text-4xl sm:text-5xl lg:text-6xl",
					)}
				>
					{/* <Icon className="absolute -right-18 -bottom-4 size-24 opacity-5" aria-hidden="true" /> */}
					{title}
					<span className="from-primary to-primary/60 bg-linear-to-r bg-clip-text text-transparent">{subtitle}</span>
				</h2>
			</header>
			{children && <div className="shrink-0">{children}</div>}
		</div>
	);
}
