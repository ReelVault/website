import { lazy, Suspense } from "react";

// Same shadcn alert-dialog stack as ConfirmAction; mounted only while a page
// with unsaved edits asks the user to confirm leaving it.
const LazyUnsavedChangesDialogContent = lazy(async () => {
	const mod = await import("@/components/unsaved-changes-dialog-content");

	return { default: mod.UnsavedChangesDialogContent };
});

export function UnsavedChangesDialog({ open, onAnswer }: { open: boolean; onAnswer: (leave: boolean) => void }) {
	return (
		<Suspense fallback={null}>
			<LazyUnsavedChangesDialogContent open={open} onAnswer={onAnswer} />
		</Suspense>
	);
}
