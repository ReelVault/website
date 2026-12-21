import { cn } from "cn";
import type { ReactNode } from "react";

import { SkipLink } from "@/components/skip-link";
import { Card } from "@/components/ui/card";

/** Full-height auth page frame: centered column, optional backdrop and top slot. */
export function AuthPageShell({
	children,
	backdrop,
	topSlot,
	width = "md",
	className,
}: {
	children: ReactNode;
	backdrop?: ReactNode;
	topSlot?: ReactNode;
	width?: "md" | "xl" | "2xl" | "5xl";
	className?: string;
}) {
	const widthClass = { md: "max-w-md", xl: "max-w-xl", "2xl": "max-w-2xl", "5xl": "max-w-5xl" }[width];

	return (
		<div
			className={cn(
				"bg-background relative flex min-h-svh w-full flex-col items-center justify-center overflow-hidden px-4 py-10",
				className,
			)}
		>
			<SkipLink />
			{backdrop}
			{topSlot}
			<main id="main-content" tabIndex={-1} className={cn("relative z-10 w-full", widthClass)}>
				{children}
			</main>
		</div>
	);
}

/** The one auth icon tile: primary-tinted square above the title. */
export function AuthIconTile({ children, size = "md" }: { children: ReactNode; size?: "md" | "lg" }) {
	return (
		<div
			className={cn(
				"border-primary/20 bg-primary/10 text-primary mx-auto flex items-center justify-center rounded-2xl border",
				size === "lg" ? "size-16" : "size-14",
			)}
		>
			{children}
		</div>
	);
}

/** Shared auth panel: card surface, centered header and the decorative blur. */
export function AuthCard({
	icon,
	title,
	subtitle,
	children,
	footer,
	className,
}: {
	icon?: ReactNode;
	title: ReactNode;
	subtitle?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	className?: string;
}) {
	return (
		<Card padding="none" className={cn("relative overflow-hidden", className)}>
			<div className="relative flex flex-col gap-0 p-8 sm:p-10">
				<header className="flex flex-col gap-4 text-center">
					{icon !== undefined && <AuthIconTile>{icon}</AuthIconTile>}
					<div>
						<h1 className="text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
						{subtitle !== undefined && <p className="text-muted-foreground mt-2 text-xs font-semibold">{subtitle}</p>}
					</div>
				</header>
				{children}
				{footer !== undefined && <div className="mt-6">{footer}</div>}
				<div className="bg-primary/10 pointer-events-none absolute -top-24 -left-24 size-48 rounded-full blur-[80px]" />
			</div>
		</Card>
	);
}
