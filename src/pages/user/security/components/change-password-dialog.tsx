import { PASSWORD_MIN_LENGTH } from "@reelvault/sdk/common/auth.constants";
import type React from "react";
import { useState } from "react";

import { useChangePassword } from "@/client/hooks/use-change-password";
import { getSdkErrorMessage, getSdkFieldErrors } from "@/client/sdk-error-message";
import { FormValidationHint } from "@/components/form-validation-hint";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useNativeValidationHint } from "@/hooks/use-native-validation-hint";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

interface ChangePasswordDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function ChangePasswordDialog({ open, onOpenChange }: ChangePasswordDialogProps) {
	const changePassword = useChangePassword();
	const { hint, formProps } = useNativeValidationHint();
	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [fieldErrors, setFieldErrors] = useState<{ current?: string; next?: string }>({});

	const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
	const canSubmit = currentPassword.length > 0 && newPassword.length >= PASSWORD_MIN_LENGTH && newPassword === confirmPassword;

	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen) {
			setCurrentPassword("");
			setNewPassword("");
			setConfirmPassword("");
			setError(null);
			setFieldErrors({});
		}

		onOpenChange(nextOpen);
	};

	const submit = async () => {
		setError(null);
		setFieldErrors({});
		try {
			await changePassword.mutateAsync({ currentPassword, newPassword });
			toast.success(m.user_password_changed());
			handleOpenChange(false);
		} catch (submitError) {
			const details = getSdkFieldErrors(submitError);
			const mapped = { current: details.currentPassword, next: details.newPassword };
			setFieldErrors(mapped);
			if (!(mapped.current || mapped.next)) setError(getSdkErrorMessage(submitError) ?? m.user_failed_to_change_password());
		}
	};

	const handleSubmit = (e: React.SubmitEvent) => {
		e.preventDefault();
		if (!canSubmit || changePassword.isPending) return;

		detach(submit());
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent size="md">
				<DialogHeader>
					<DialogTitle>{m.user_change_password()}</DialogTitle>
					<DialogDescription>{m.user_change_password_description()}</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} {...formProps} className="flex flex-col gap-4 py-2">
					<FormValidationHint hint={hint} />
					<div className="flex flex-col gap-2">
						<label htmlFor="change-password-current" className="text-muted-foreground text-xs font-semibold">
							{m.user_current_password()}
						</label>
						<Input
							id="change-password-current"
							type="password"
							autoComplete="current-password"
							required
							value={currentPassword}
							aria-invalid={Boolean(fieldErrors.current)}
							aria-describedby={fieldErrors.current ? "change-password-current-error" : undefined}
							onChange={(e) => {
								setCurrentPassword(e.target.value);
								setFieldErrors((current) => ({ ...current, current: undefined }));
							}}
						/>
						{fieldErrors.current && <FieldError id="change-password-current-error">{fieldErrors.current}</FieldError>}
					</div>
					<div className="flex flex-col gap-2">
						<label htmlFor="change-password-new" className="text-muted-foreground text-xs font-semibold">
							{m.user_new_password()}
						</label>
						<Input
							id="change-password-new"
							type="password"
							autoComplete="new-password"
							required
							minLength={PASSWORD_MIN_LENGTH}
							value={newPassword}
							aria-invalid={Boolean(fieldErrors.next)}
							aria-describedby={fieldErrors.next ? "change-password-new-error" : undefined}
							onChange={(e) => {
								setNewPassword(e.target.value);
								setFieldErrors((current) => ({ ...current, next: undefined }));
							}}
						/>
						{fieldErrors.next && <FieldError id="change-password-new-error">{fieldErrors.next}</FieldError>}
						<p className="text-muted-foreground text-xs">{m.user_password_min_length()}</p>
					</div>
					<div className="flex flex-col gap-2">
						<label htmlFor="change-password-confirm" className="text-muted-foreground text-xs font-semibold">
							{m.user_confirm_new_password()}
						</label>
						<Input
							id="change-password-confirm"
							type="password"
							autoComplete="new-password"
							required
							aria-invalid={mismatch}
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
						/>
						{mismatch && <p className="text-destructive text-xs">{m.user_passwords_do_not_match()}</p>}
					</div>
					{error && (
						<p role="alert" className="text-destructive text-sm">
							{error}
						</p>
					)}
					<DialogFooter className="mt-4">
						<Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
							{m.common_cancel()}
						</Button>
						<Button type="submit" disabled={changePassword.isPending || !canSubmit}>
							{m.common_save()}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
