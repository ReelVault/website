import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";

interface DeleteUserDialogProps {
	/** Name of the user being deleted; `null` closes the dialog. */
	userName: string | null;
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}

/** Confirmation for the irreversible account deletion triggered from the user list. */
export function DeleteUserDialog({ userName, isPending, onOpenChange, onConfirm }: DeleteUserDialogProps) {
	// A deletion in flight must not be dismissible (Escape, backdrop, X):
	// the detached mutation would keep running behind a closed dialog.
	const handleOpenChange = (open: boolean) => {
		if (open || !isPending) onOpenChange(open);
	};

	return (
		<Dialog open={userName !== null} onOpenChange={handleOpenChange}>
			<DialogContent size="md">
				<DialogHeader>
					<DialogTitle>{m.admin_users_delete_account_confirm({ name: userName ?? "" })}</DialogTitle>
					<DialogDescription>{m.admin_users_delete_account_warning()}</DialogDescription>
				</DialogHeader>
				<DialogFooter className="gap-2 sm:justify-end">
					<Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={isPending}>
						{m.common_cancel()}
					</Button>
					<Button type="button" variant="destructive" onClick={onConfirm} disabled={isPending}>
						{m.admin_users_delete_account()}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
