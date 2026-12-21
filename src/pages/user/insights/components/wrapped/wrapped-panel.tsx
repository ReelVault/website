import { cn } from "cn";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

/** The common Wrapped tile: subtle card surface, caller-owned inner spacing. */
export function WrappedPanel({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<Card variant="subtle" padding="none">
			<div className={cn("p-6", className)}>{children}</div>
		</Card>
	);
}
