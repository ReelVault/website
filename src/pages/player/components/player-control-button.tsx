import { cn } from "cn";
import type { ReactElement, ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { controlButtonVariants } from "./player-control-button.variants";

export function PlayerControlButton({
	description,
	ariaLabel,
	variant = "icon",
	render,
	children,
	className,
}: {
	/** Tooltip text. */
	description: string;
	/** Required accessible name of the control, separate from the hover tooltip. */
	ariaLabel: string;
	variant?: keyof typeof controlButtonVariants;
	render: ReactElement;
	children: ReactNode;
	className?: string;
}) {
	return (
		<Tooltip>
			<TooltipTrigger render={render} aria-label={ariaLabel} className={cn(controlButtonVariants[variant], className)}>
				{children}
			</TooltipTrigger>
			<TooltipContent>{description}</TooltipContent>
		</Tooltip>
	);
}
