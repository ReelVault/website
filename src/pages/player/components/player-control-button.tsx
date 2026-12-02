import { cn } from "cn";
import type { ReactElement, ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { controlButtonVariants } from "./player-control-button.variants";

export function PlayerControlButton({
	description,
	variant = "icon",
	render,
	children,
	className,
}: {
	description: string;
	variant?: keyof typeof controlButtonVariants;
	render: ReactElement;
	children: ReactNode;
	className?: string;
}) {
	return (
		<Tooltip>
			<TooltipTrigger render={render} className={cn(controlButtonVariants[variant], className)}>
				{children}
			</TooltipTrigger>
			<TooltipContent>{description}</TooltipContent>
		</Tooltip>
	);
}
