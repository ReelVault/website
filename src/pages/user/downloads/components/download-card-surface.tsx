import { cn } from "cn";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

const TONE_VARIANT = {
	ready: "subtle",
	active: "accent",
	failed: "muted",
} as const;

/** One card shell for every download state: same radius, padding and border weight. */
export function DownloadCardSurface({
	tone,
	children,
	className,
}: {
	tone: keyof typeof TONE_VARIANT;
	children: ReactNode;
	className?: string;
}) {
	return (
		<Card variant={TONE_VARIANT[tone]} padding="compact" className={cn("gap-4", className)}>
			{children}
		</Card>
	);
}
