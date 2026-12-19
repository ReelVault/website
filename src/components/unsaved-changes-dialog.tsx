import { UnsavedChangesDialogContent } from "@/components/unsaved-changes-dialog-content";

// Same shadcn alert-dialog stack as ConfirmAction; mounted only while a page
// with unsaved edits asks the user to confirm leaving it.
export function UnsavedChangesDialog({
	open,
	onAnswer,
	description,
}: {
	open: boolean;
	onAnswer: (leave: boolean) => void;
	/** Overrides the default settings wording for pages that are not settings. */
	description?: string;
}) {
	return <UnsavedChangesDialogContent open={open} onAnswer={onAnswer} description={description} />;
}
