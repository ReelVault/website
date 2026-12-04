import { cn } from "cn";
import type { ReactNode } from "react";

/**
 * The one public page header: the page's h1, an optional description, actions, media slot
 * and content below (tabs, filters). The display size is the browse-page hero; the compact
 * size is for utility and task pages and drops the divider band. The surface decides whether
 * the header belongs to the edge-to-edge browse canvas or the centered shell.
 */
export function PageHeader({
	title,
	description,
	actions,
	media,
	children,
	surface = "canvas",
	contained = true,
	size = "display",
	bordered,
	className,
	titleClassName,
}: {
	title: string;
	/** Copy under the title; compact headers set it at the small text size. */
	description?: ReactNode;
	actions?: ReactNode;
	/** Logo or other leading art (taxonomy pages). */
	media?: ReactNode;
	children?: ReactNode;
	surface?: "canvas" | "shell";
	/** Set false inside an existing shell (details column). */
	contained?: boolean;
	/** Display is the large browse title; compact is a smaller title for utility and task pages. */
	size?: "display" | "compact";
	/** Divider band under the header. Defaults on for display headers and off for compact ones. */
	bordered?: boolean;
	className?: string;
	/** Compact titles for narrow columns (mobile details). */
	titleClassName?: string;
}) {
	const container = surface === "shell" ? "cinema-shell" : "cinema-canvas";
	const compact = size === "compact";
	const showBand = bordered ?? !compact;

	return (
		<header
			className={cn("flex flex-col gap-5", contained && container, showBand ? "border-border/70 mb-8 border-b pb-8" : "pb-2", className)}
		>
			<div className={cn("flex flex-wrap items-end justify-between gap-4", media !== undefined && "sm:flex-nowrap")}>
				{media !== undefined && <div className="shrink-0">{media}</div>}
				<div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
					<h1 className={cn("cinema-title", compact && "text-2xl sm:text-3xl", titleClassName)}>{title}</h1>
					{actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
				</div>
			</div>
			{description !== undefined && (
				<p className={cn(compact ? "text-muted-foreground max-w-2xl text-sm leading-relaxed" : "cinema-copy")}>{description}</p>
			)}
			{children}
		</header>
	);
}
