import { cn } from "cn";
import type { ReactNode } from "react";

/**
 * The one public page header: the page's h1, actions, media slot and content below
 * (tabs, filters). The title says what the page is, so there is no kicker or
 * descriptive paragraph. The surface decides whether it belongs to the edge-to-edge
 * browse canvas or the centered shell.
 */
export function PageHeader({
	title,
	actions,
	media,
	children,
	surface = "canvas",
	contained = true,
	bordered = true,
	className,
	titleClassName,
}: {
	title: string;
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
		<header
			className={cn("flex flex-col gap-5", contained && container, bordered ? "border-border/70 mb-8 border-b pb-8" : "pb-2", className)}
		>
			<div className={cn("flex flex-wrap items-end justify-between gap-4", media !== undefined && "sm:flex-nowrap")}>
				{media !== undefined && <div className="shrink-0">{media}</div>}
				<div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
					<h1 className={cn("cinema-title", titleClassName)}>{title}</h1>
					{actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
				</div>
			</div>
			{children}
		</header>
	);
}
