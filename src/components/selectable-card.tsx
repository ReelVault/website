import { cn } from "cn";
import type { ComponentProps, MouseEvent, ReactNode } from "react";

import { Card } from "@/components/ui/card";

/** Label wrapper for radio-based selection cards; the radio stays the real control. */
export function SelectableLabelCard({
	htmlFor,
	selected,
	children,
	className,
	contentClassName,
}: {
	htmlFor: string;
	selected: boolean;
	children: ReactNode;
	className?: string;
	contentClassName?: string;
}) {
	return (
		<label htmlFor={htmlFor} className={cn("block w-full cursor-pointer", className)}>
			<Card variant={selected ? "interactive" : "subtle"} selected={selected} padding="none">
				<div className={cn("p-3", contentClassName)}>{children}</div>
			</Card>
		</label>
	);
}

/**
 * One pressed-state card for lists and grids. The button owns semantics and
 * keyboard/focus; Card owns the selected/interactive ring and surface.
 */
export function SelectableCard({
	selected,
	onSelect,
	onClick,
	buttonProps,
	disabled = false,
	children,
	className,
	contentClassName,
	ariaLabel,
}: {
	selected: boolean;
	onSelect?: () => void;
	/** When the caller needs the original event (e.g. `data-sort-mode`). */
	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
	buttonProps?: Omit<ComponentProps<"button">, "type" | "className" | "disabled" | "aria-pressed" | "aria-label" | "onClick"> &
		Record<`data-${string}`, string | number | boolean | undefined>;
	disabled?: boolean;
	children: ReactNode;
	className?: string;
	contentClassName?: string;
	ariaLabel?: string;
}) {
	return (
		<button
			{...buttonProps}
			type="button"
			aria-pressed={selected}
			aria-label={ariaLabel}
			disabled={disabled}
			onClick={(event) => {
				onClick?.(event);
				onSelect?.();
			}}
			className={cn("block w-full text-left disabled:pointer-events-none disabled:opacity-50", className)}
		>
			<Card variant={selected ? "interactive" : "subtle"} selected={selected} padding="none">
				<div className={cn("p-3", contentClassName)}>{children}</div>
			</Card>
		</button>
	);
}
