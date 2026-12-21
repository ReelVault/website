import { useRef } from "react";

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { m } from "@/paraglide/messages";

/** Warns before selecting a raw ASS/SSA track the browser renderer cannot draw faithfully. */
export function AssBurnInConfirmation({ open, onConfirm, onCancel }: { open: boolean; onConfirm: () => void; onCancel: () => void }) {
	const confirmedRef = useRef(false);
	const handleConfirm = () => {
		confirmedRef.current = true;
		onConfirm();
	};
	const handleOpenChange = (nextOpen: boolean) => {
		if (nextOpen) return;
		if (confirmedRef.current) {
			confirmedRef.current = false;

			return;
		}
		onCancel();
	};

	return (
		<AlertDialog open={open} onOpenChange={handleOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{m.player_ass_burn_in_title()}</AlertDialogTitle>
					<AlertDialogDescription>{m.player_ass_burn_in_description()}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{m.common_cancel()}</AlertDialogCancel>
					<AlertDialogAction type="button" onClick={handleConfirm}>
						{m.player_ass_burn_in_confirm()}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
