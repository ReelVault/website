import type { AdminCreateUser } from "@reelvault/sdk";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@reelvault/sdk/common/auth.constants";
import { isValidEmail } from "@reelvault/sdk/common/email";
import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import { Check, CircleAlert, KeyRound, ShieldCheck, UserPlus, UserRound } from "lucide-react";
import { useState } from "react";

import { getSdkFieldErrors } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { FormValidationHint } from "@/components/form-validation-hint";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNativeValidationHint } from "@/hooks/use-native-validation-hint";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface CreateUserFormValues {
	name: string;
	email: string;
	password: string;
	role: "user" | "admin";
}

type FieldErrors = Partial<Record<keyof CreateUserFormValues, string>>;

const EMPTY_VALUES: CreateUserFormValues = { name: "", email: "", password: "", role: "user" };

function validate(values: CreateUserFormValues): FieldErrors {
	const errors: FieldErrors = {};
	// The server's e-mail contract does not trim, so the form trims at its boundary
	// before validating and submitting the address.
	const email = values.email.trim();
	if (!values.name.trim()) errors.name = m.admin_users_form_name_required();
	if (!email) errors.email = m.admin_users_form_email_required();
	else if (!isValidEmail(email)) errors.email = m.form_validation_email();
	if (values.password.length < PASSWORD_MIN_LENGTH) errors.password = m.admin_users_form_password_required();

	return errors;
}

function CreateUserSummary({ values }: { values: CreateUserFormValues }) {
	const ready = Object.keys(validate(values)).length === 0;
	const checks = [
		{ label: m.admin_users_form_name_required(), ok: values.name.trim().length > 0 },
		{ label: m.admin_users_form_email_required(), ok: isValidEmail(values.email.trim()) },
		{ label: m.admin_users_form_password_required(), ok: values.password.length >= PASSWORD_MIN_LENGTH },
	];

	return (
		<AdminSection title={m.admin_users_form_summary_title()}>
			<dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
				<dt className="text-muted-foreground">{m.admin_users_role_label()}</dt>
				<dd className="text-foreground truncate font-medium">
					{values.role === "admin" ? m.admin_users_role_admin() : m.admin_users_role_user()}
				</dd>
			</dl>
			<ul className="border-border/70 mt-4 flex flex-col gap-2 border-t pt-3">
				{checks.map((check) => (
					<li key={check.label} className={cn("flex items-start gap-2 text-xs", check.ok ? "text-muted-foreground" : "text-destructive")}>
						{check.ok ? (
							<Check className="mt-px size-3.5 shrink-0" aria-hidden="true" />
						) : (
							<CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
						)}
						<span>{check.label}</span>
					</li>
				))}
			</ul>
			<p className="text-muted-foreground mt-3 text-xs">
				{ready ? m.admin_users_account_signup_desc() : m.admin_users_invalid_fields_hint()}
			</p>
		</AdminSection>
	);
}

/** Full-page create form: identity, role and the initial password are sent in one request. */
export function CreateUserForm({
	onCreate,
	onCancel,
	isCreating,
	serverError,
}: {
	onCreate: (body: AdminCreateUser) => Promise<boolean>;
	onCancel: () => void;
	isCreating: boolean;
	serverError?: unknown;
}) {
	const { hint, formProps } = useNativeValidationHint();
	const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
	const [submitError, setSubmitError] = useState<string | null>(null);
	const serverFieldErrors = getSdkFieldErrors(serverError);
	const visibleFieldErrors: FieldErrors = { ...serverFieldErrors, ...fieldErrors };
	const hasServerFieldError =
		visibleFieldErrors.name !== undefined || visibleFieldErrors.email !== undefined || visibleFieldErrors.password !== undefined;

	const form = useForm({
		defaultValues: { ...EMPTY_VALUES },
		onSubmit: async ({ value }) => {
			const errors = validate(value);
			setFieldErrors(errors);
			if (Object.keys(errors).length > 0) return;

			setSubmitError(null);
			const created = await onCreate({
				name: value.name.trim(),
				email: value.email.trim(),
				password: value.password,
				role: value.role,
			});
			// A failed create keeps every field and what was typed.
			if (!created) setSubmitError(m.admin_users_failed_to_create());
		},
	});

	// Blur validates the whole form live and a corrected field clears its own
	// error at once, so the messages never freeze at submit-time values.
	const validateOnBlur = () => {
		setFieldErrors(validate(form.state.values));
	};
	const clearFieldError = (name: keyof CreateUserFormValues) =>
		setFieldErrors((previous) => (previous[name] ? { ...previous, [name]: undefined } : previous));

	return (
		<form
			className="flex min-w-0 flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault();
				detach(form.handleSubmit());
			}}
			{...formProps}
		>
			<FormValidationHint hint={hint} />
			<div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
				<div className="flex min-w-0 flex-col gap-5">
					<AdminFormSection title={m.admin_users_form_identity_title()} icon={UserRound}>
						<form.Field name="name">
							{(field) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="create-user-name">{m.common_name()}</Label>
									<Input
										id="create-user-name"
										name="user-name"
										autoComplete="name"
										required
										maxLength={100}
										value={field.state.value}
										onBlur={validateOnBlur}
										onChange={(event) => {
											field.handleChange(event.target.value);
											clearFieldError("name");
										}}
										aria-invalid={visibleFieldErrors.name !== undefined}
										aria-describedby={visibleFieldErrors.name ? "create-user-name-error" : undefined}
									/>
									{visibleFieldErrors.name && <FieldError id="create-user-name-error">{visibleFieldErrors.name}</FieldError>}
								</div>
							)}
						</form.Field>
						<form.Field name="email">
							{(field) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="create-user-email">{m.common_email_label()}</Label>
									<Input
										id="create-user-email"
										name="user-email"
										type="email"
										autoComplete="email"
										required
										value={field.state.value}
										onBlur={validateOnBlur}
										onChange={(event) => {
											field.handleChange(event.target.value);
											clearFieldError("email");
										}}
										aria-invalid={visibleFieldErrors.email !== undefined}
										aria-describedby={visibleFieldErrors.email ? "create-user-email-error" : undefined}
									/>
									{visibleFieldErrors.email && <FieldError id="create-user-email-error">{visibleFieldErrors.email}</FieldError>}
								</div>
							)}
						</form.Field>
					</AdminFormSection>

					<AdminFormSection title={m.admin_users_form_role_title()} description={m.admin_users_form_role_desc()} icon={ShieldCheck}>
						<form.Field name="role">
							{(field) => (
								<div className="flex flex-col gap-1.5">
									<Label>{m.admin_users_role_label()}</Label>
									<Select value={field.state.value} onValueChange={(value) => value !== null && field.handleChange(value)}>
										<SelectTrigger className="w-full" aria-label={m.admin_users_role_label()}>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												<SelectItem value="user">{m.admin_users_user_word()}</SelectItem>
												<SelectItem value="admin">{m.admin_users_role_admin()}</SelectItem>
											</SelectGroup>
										</SelectContent>
									</Select>
								</div>
							)}
						</form.Field>
					</AdminFormSection>

					<AdminFormSection title={m.admin_users_form_security_title()} icon={KeyRound}>
						<form.Field name="password">
							{(field) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="create-user-password">{m.app_password()}</Label>
									<Input
										id="create-user-password"
										name="user-password"
										type="password"
										autoComplete="new-password"
										required
										minLength={PASSWORD_MIN_LENGTH}
										maxLength={PASSWORD_MAX_LENGTH}
										value={field.state.value}
										onBlur={validateOnBlur}
										onChange={(event) => {
											field.handleChange(event.target.value);
											clearFieldError("password");
										}}
										aria-invalid={visibleFieldErrors.password !== undefined}
										aria-describedby={visibleFieldErrors.password ? "create-user-password-error" : undefined}
									/>
									{visibleFieldErrors.password && <FieldError id="create-user-password-error">{visibleFieldErrors.password}</FieldError>}
								</div>
							)}
						</form.Field>
					</AdminFormSection>
				</div>

				<aside className="min-w-0 self-start lg:sticky lg:top-4">
					<form.Subscribe selector={(state) => state.values}>{(values) => <CreateUserSummary values={values} />}</form.Subscribe>
				</aside>
			</div>

			{submitError && !hasServerFieldError && (
				<Alert variant="destructive">
					<CircleAlert />
					<AlertDescription>{submitError}</AlertDescription>
				</Alert>
			)}

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<form.Subscribe selector={(state) => Object.keys(validate(state.values)).length > 0}>
					{(invalid) => (
						<AsyncButton
							type="submit"
							isPending={isCreating}
							pendingLabel={m.admin_users_creating_account()}
							disabled={invalid}
							className="gap-2"
						>
							<UserPlus className="size-4" />
							{m.app_create_account()}
						</AsyncButton>
					)}
				</form.Subscribe>
			</AdminStickyActions>
		</form>
	);
}
