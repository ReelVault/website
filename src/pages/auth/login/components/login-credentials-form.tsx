import { ArrowRight, Lock, QrCode as QrCodeIcon, User } from "lucide-react";
import { useState } from "react";
import { getSdkFieldErrors } from "@/client/sdk-error-message";
import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { FormFieldError } from "@/components/form-field-error";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { fieldErrorProps, getFormValue } from "@/utils/form-utils";

/** "credentials" step: email + password + switch to quick-connect. */
export function LoginCredentialsForm({
	error,
	isPending,
	onSubmit,
	onQuickConnect,
}: {
	error: Error | null;
	isPending: boolean;
	onSubmit: (values: { email: string; password: string }) => Promise<void>;
	onQuickConnect: () => void;
}) {
	// Native validation blocks submit silently; surface a localized hint instead
	// of the browser's own bubble. A typeMismatch means the email format (not a
	// missing field) is the problem, so the hint names it.
	const [hint, setHint] = useState<"none" | "required" | "email-format">("none");
	const [showPassword, setShowPassword] = useState(false);
	const fieldErrors = getSdkFieldErrors(error);
	const hasFieldErrors = Boolean(fieldErrors.email ?? fieldErrors.password);

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (isPending) return;

		const formData = new FormData(event.currentTarget);

		detach(
			onSubmit({
				email: getFormValue(formData, "email"),
				password: getFormValue(formData, "password"),
			}),
		);
	};

	return (
		<form
			onSubmit={handleSubmit}
			onInvalid={(event) => {
				event.preventDefault();
				const target = event.target;
				const isEmailFormat = target instanceof HTMLInputElement && target.validity.typeMismatch;
				setHint(isEmailFormat ? "email-format" : "required");
			}}
			onInput={() => setHint("none")}
			className="mt-10 flex flex-col gap-6"
			name="login"
			autoComplete="on"
		>
			{error && !hasFieldErrors && <AppErrorState title={m.auth_authorization_error()} error={error} />}
			{hint !== "none" && (
				<p role="alert" className="text-destructive text-sm">
					{hint === "email-format" ? m.auth_login_email_format_hint() : m.auth_login_required_hint()}
				</p>
			)}
			<FieldGroup>
				<Field data-invalid={Boolean(fieldErrors.email)}>
					<Label htmlFor="login-email">{m.auth_email_address()}</Label>
					<InputGroup>
						<InputGroupAddon>
							<User className="size-4" aria-hidden="true" />
						</InputGroupAddon>
						<InputGroupInput
							id="login-email"
							name="email"
							type="email"
							autoComplete="username"
							required
							placeholder={m.auth_email_address()}
							{...fieldErrorProps(fieldErrors.email, "login-email-error")}
							autoFocus
						/>
					</InputGroup>
					<FormFieldError id="login-email-error" error={fieldErrors.email} />
				</Field>
				<Field data-invalid={Boolean(fieldErrors.password)}>
					<Label htmlFor="login-password">{m.app_password()}</Label>
					<InputGroup>
						<InputGroupAddon>
							<Lock className="size-4" aria-hidden="true" />
						</InputGroupAddon>
						<InputGroupInput
							id="login-password"
							name="password"
							type={showPassword ? "text" : "password"}
							autoComplete="current-password"
							required
							placeholder={m.app_password()}
							{...fieldErrorProps(fieldErrors.password, "login-password-error")}
						/>
						<InputGroupButton
							type="button"
							size="sm"
							aria-label={showPassword ? m.auth_hide_password() : m.auth_show_password()}
							aria-pressed={showPassword}
							onClick={() => setShowPassword((visible) => !visible)}
						>
							{showPassword ? m.auth_hide() : m.auth_show()}
						</InputGroupButton>
					</InputGroup>
					<FormFieldError id="login-password-error" error={fieldErrors.password} />
				</Field>
			</FieldGroup>

			<AsyncButton
				type="submit"
				className="h-12 w-full rounded-xl text-base font-semibold"
				isPending={isPending}
				pendingLabel={m.auth_login_pending()}
			>
				{m.auth_login_submit()}
				<ArrowRight data-icon="inline-end" className="size-4" aria-hidden="true" />
			</AsyncButton>

			<div className="relative flex items-center justify-center py-1">
				<div className="absolute inset-0 flex items-center">
					<span className="border-border/60 w-full border-t" />
				</div>
				<span className="bg-card/75 text-muted-foreground relative px-3 text-xs font-semibold">{m.auth_or_divider()}</span>
			</div>

			<Button size="lg" type="button" variant="outline" className="w-full" onClick={onQuickConnect}>
				<QrCodeIcon className="size-4" /> {m.auth_quick_connect_button()}
			</Button>
		</form>
	);
}
