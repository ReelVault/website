import { lazy, Suspense } from "react";
import type { ConfirmActionProps } from "./confirm-action-content";

// The alert-dialog/base-ui stack is only needed once someone asks for a
// confirmation. Loading it here keeps it out of every page's eager graph;
// the null fallback avoids a spinner flash and the dialog is ready before a
// user can reach the trigger.
const LazyConfirmActionContent = lazy(async () => {
	const mod = await import("@/components/confirm-action-content");

	return { default: mod.ConfirmActionContent };
});

export function ConfirmAction(props: ConfirmActionProps) {
	return (
		<Suspense fallback={null}>
			<LazyConfirmActionContent {...props} />
		</Suspense>
	);
}
