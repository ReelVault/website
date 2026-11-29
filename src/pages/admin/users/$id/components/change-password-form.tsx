import type { AdminSetUserPassword } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field";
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

	const form = useForm({
		defaultValues: { ...EMPTY_VALUES },
		onSubmit: async ({ value }) => {
			setError(undefined);

			if (value.password.length < 8) {
				setError(m.app_password_min_length());

				return;
			}

			if (value.password !== value.confirm) {
				setError(m.admin_users_passwords_mismatch());

				return;
			}

			await onSubmit({ newPassword: value.password });
			onCancel();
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
								minLength={8}
								maxLength={128}
								value={field.state.value}
								onChange={(event) => {
									field.handleChange(event.target.value);
									setError(undefined);
								}}
							/>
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
								minLength={8}
								value={field.state.value}
								onChange={(event) => {
									field.handleChange(event.target.value);
									setError(undefined);
								}}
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
