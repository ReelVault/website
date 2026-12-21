import { Sparkles } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";
import { currentYear } from "@/utils/date-utils";

const LazyInsightsWrappedContent = lazy(async () => {
	const mod = await import("./insights-wrapped-content");

	return { default: mod.InsightsWrappedContent };
});

/**
 * Trigger + modal in one — the heavy chunk (slides + wrapped query) loads
 * only on first open, not on page mount.
 */
export function InsightsWrappedModal() {
	const year = currentYear();
	const [isOpen, setIsOpen] = useState(false);

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => {
				setIsOpen(open);
			}}
		>
			<DialogTrigger
				render={
					<Button type="button" variant="default" size="sm" className="group relative overflow-hidden">
						<Sparkles className="mr-2 size-4" aria-hidden="true" />
						<span>{m.user_wrapped_title({ year })}</span>
					</Button>
				}
			/>

			{isOpen && (
				<Suspense fallback={null}>
					<LazyInsightsWrappedContent year={year} />
				</Suspense>
			)}
		</Dialog>
	);
}
