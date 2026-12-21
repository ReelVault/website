import type React from "react";
import { useState } from "react";

import { useTwoFactor } from "@/client/hooks/use-two-factor";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

interface TwoFactorDisableDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function TwoFactorDisableDialog({ open, onOpenChange }: TwoFactorDisableDialogProps) {
	const { disableMutation } = useTwoFactor();
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);

	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen) {
			setPassword("");
			setError(null);
		}

		onOpenChange(nextOpen);
	};

	const disableTwoFactor = async (passwordValue: string) => {
		setError(null);
		try {
			await disableMutation.mutateAsync({ password: passwordValue });
			toast.success(m.user_2fa_turned_off());
			handleOpenChange(false);
		} catch (disableError) {
			setError(getSdkErrorMessage(disableError) ?? m.user_failed_to_disable_2fa());
		}
	};

	const handleDisable = (e: React.SubmitEvent) => {
		e.preventDefault();
		if (!password || disableMutation.isPending) return;

		detach(disableTwoFactor(password));
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent size="md">
				<DialogHeader>
					<DialogTitle>{m.user_disable_2fa()}</DialogTitle>
					<DialogDescription>{m.user_enter_password_disable_2fa()}</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleDisable} className="flex flex-col gap-4 py-2">
					<div className="flex flex-col gap-2">
						<label htmlFor="2fa-disable-password" className="text-muted-foreground text-xs font-semibold">
							{m.user_account_password()}
						</label>
						<Input
							id="2fa-disable-password"
							type="password"
							autoComplete="current-password"
							required
							placeholder={m.user_your_password()}
							value={password}
							aria-invalid={Boolean(error)}
							aria-describedby={error ? "2fa-disable-password-error" : undefined}
							onChange={(e) => {
								setPassword(e.target.value);
								setError(null);
							}}
						/>
						{error && <FieldError id="2fa-disable-password-error">{error}</FieldError>}
					</div>
					<DialogFooter className="mt-4">
						<Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
							{m.common_cancel()}
						</Button>
						<Button type="submit" variant="destructive" disabled={disableMutation.isPending || !password}>
							{disableMutation.isPending ? m.user_disabling() : m.user_confirm_disable_2fa()}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
