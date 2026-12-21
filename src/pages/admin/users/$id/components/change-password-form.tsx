import type { AdminSetUserPassword } from "@reelvault/sdk";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@reelvault/sdk/common/auth.constants";
import { useForm } from "@tanstack/react-form";
import { KeyRound } from "lucide-react";
import { useState } from "react";

import { getSdkErrorMessage, getSdkFieldErrors } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface PasswordFormValues {
	password: string;
	confirm: string;
}

const EMPTY_VALUES: PasswordFormValues = { password: "", confirm: "" };

/** Admin password change: the server owns the 2FA rules, the form enforces length and match. */
export function ChangePasswordForm({
	onSubmit,
	onCancel,
	isPending,
}: {
	onSubmit: (body: AdminSetUserPassword) => Promise<unknown>;
	onCancel: () => void;
	isPending: boolean;
}) {
	const [error, setError] = useState<string | undefined>();
	const [fieldErrors, setFieldErrors] = useState<{ password?: string }>({});

	const form = useForm({
		defaultValues: { ...EMPTY_VALUES },
		onSubmit: async ({ value }) => {
			setError(undefined);
			setFieldErrors({});

			if (value.password.length < PASSWORD_MIN_LENGTH) {
				setError(m.app_password_min_length());

				return;
			}

			if (value.password !== value.confirm) {
				setError(m.admin_users_passwords_mismatch());

				return;
			}

			try {
				await onSubmit({ newPassword: value.password });
				onCancel();
			} catch (submitError) {
				const details = getSdkFieldErrors(submitError);
				const passwordError = details.newPassword ?? details.password;
				if (passwordError) {
					setFieldErrors({ password: passwordError });
				} else {
					setError(getSdkErrorMessage(submitError) ?? m.toast_password_change_failed());
				}
			}
		},
	});

	return (
		<form
			className="flex min-w-0 flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault();
				detach(form.handleSubmit());
			}}
		>
			<AdminFormSection title={m.admin_users_change_password()} description={m.admin_users_set_password_desc()} icon={KeyRound}>
				<form.Field name="password">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<FieldLabel htmlFor="new-password">{m.admin_users_new_password()}</FieldLabel>
							<Input
								id="new-password"
								name="new-password"
								type="password"
								autoComplete="new-password"
								required
								minLength={PASSWORD_MIN_LENGTH}
								maxLength={PASSWORD_MAX_LENGTH}
								value={field.state.value}
								onChange={(event) => {
									field.handleChange(event.target.value);
									setError(undefined);
									setFieldErrors((current) => ({ ...current, password: undefined }));
								}}
								aria-invalid={Boolean(fieldErrors.password)}
								aria-describedby={fieldErrors.password ? "new-password-error" : undefined}
							/>
							{fieldErrors.password && <FieldError id="new-password-error">{fieldErrors.password}</FieldError>}
						</div>
					)}
				</form.Field>
				<form.Field name="confirm">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<FieldLabel htmlFor="confirm-password">{m.app_repeat_password()}</FieldLabel>
							<Input
								id="confirm-password"
								name="confirm-password"
								type="password"
								autoComplete="new-password"
								required
								minLength={PASSWORD_MIN_LENGTH}
								value={field.state.value}
								onChange={(event) => {
									field.handleChange(event.target.value);
									setError(undefined);
								}}
								aria-invalid={Boolean(error)}
							/>
						</div>
					)}
				</form.Field>
				{error && (
					<p role="alert" className="text-destructive text-sm">
						{error}
					</p>
				)}
			</AdminFormSection>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<AsyncButton type="submit" isPending={isPending} pendingLabel={m.admin_users_changing_password()} className="gap-2">
					<KeyRound className="size-4" />
					{m.admin_users_change_password()}
				</AsyncButton>
			</AdminStickyActions>
		</form>
	);
}
