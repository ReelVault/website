import { cn } from "cn";
import type { ReactNode } from "react";

/**
 * The one public page header: a kicker, the page's h1, optional description,
 * actions, media slot and content below (tabs, filters). The surface decides
 * whether it belongs to the edge-to-edge browse canvas or the centered shell.
 */
export function PageHeader({
	kicker,
	title,
	description,
	actions,
	media,
	children,
	surface = "canvas",
	contained = true,
	bordered = true,
	className,
	titleClassName,
}: {
	kicker?: ReactNode;
	title: string;
	description?: ReactNode;
	actions?: ReactNode;
	/** Logo or other leading art (taxonomy pages). */
	media?: ReactNode;
	children?: ReactNode;
	surface?: "canvas" | "shell";
	/** Set false inside an existing shell (details column). */
	contained?: boolean;
	bordered?: boolean;
	className?: string;
	/** Compact titles for narrow columns (mobile details). */
	titleClassName?: string;
}) {
	const container = surface === "shell" ? "cinema-shell" : "cinema-canvas";

	return (
		<header className={cn("flex flex-col gap-5", contained && container, bordered ? "border-border/70 border-b pb-8" : "pb-2", className)}>
			<div className={cn("flex flex-wrap items-end justify-between gap-4", media !== undefined && "sm:flex-nowrap")}>
				{media !== undefined && <div className="shrink-0">{media}</div>}
				<div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
					<div className="flex min-w-0 flex-col gap-2">
						{kicker !== undefined && <p className="cinema-kicker">{kicker}</p>}
						<h1 className={cn("cinema-title", titleClassName)}>{title}</h1>
						{description !== undefined && <p className="cinema-copy">{description}</p>}
					</div>
					{actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
				</div>
			</div>
			{children}
		</header>
	);
}
