import { lazy, Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

// The restore wizard is a dialog most first runs never open.
const SetupRestoreDialog = lazy(async () => {
	const mod = await import("./setup-restore-dialog");

	return { default: mod.SetupRestoreDialog };
});

/** Entry point to restore an existing backup instead of creating the first administrator. */
export function SetupRestoreEntry({
	tokenRequired,
	setupToken,
	onSetupTokenChange,
}: {
	tokenRequired: boolean;
	setupToken: string;
	onSetupTokenChange: (value: string) => void;
}) {
	const [open, setOpen] = useState(false);

	return (
		<>
			<div className="border-border bg-muted/20 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
				<div className="flex min-w-0 flex-col gap-0.5">
					<h2 className="text-sm font-medium">{m.setup_restore_entry()}</h2>
					<p className="text-muted-foreground text-xs">{m.setup_restore_entry_hint()}</p>
				</div>
				<Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
					{m.setup_restore_entry()}
				</Button>
			</div>
			{open && (
				<Suspense fallback={null}>
					<SetupRestoreDialog
						open
						onOpenChange={(next) => {
							if (!next) setOpen(false);
						}}
						tokenRequired={tokenRequired}
						setupToken={setupToken}
						onSetupTokenChange={onSetupTokenChange}
					/>
				</Suspense>
			)}
		</>
	);
}
