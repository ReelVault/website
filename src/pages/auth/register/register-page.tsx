import { ParaglideMessage } from "@inlang/paraglide-js-react";
import { PASSWORD_MIN_LENGTH } from "@reelvault/sdk/common/auth.constants";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, IdCard, Lock, Mail } from "lucide-react";
import { type ReactNode, useState } from "react";

import { useRegister } from "@/client/hooks/use-auth";
import { getSdkFieldErrors } from "@/client/sdk-error-message";
import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { FormFieldError } from "@/components/form-field-error";
import { FormValidationHint } from "@/components/form-validation-hint";
import { Logo } from "@/components/logo";
import { SimpleAnimation } from "@/components/simple-animation";
import { Field, FieldDescription, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { useNativeValidationHint } from "@/hooks/use-native-validation-hint";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { useSpatialNavigation } from "@/lib/use-spatial-navigation";
import { m } from "@/paraglide/messages";
import { fieldErrorProps, getFormValue } from "@/utils/form-utils";

import { AuthCard, AuthPageShell } from "../components/auth-card";

type InlineMarkupRenderer = (props: { children?: ReactNode }) => ReactNode;

// Module-level renderers keep the markup object identity stable across renders.
const joinBrandMarkup: { brand: InlineMarkupRenderer } = {
	brand: ({ children }) => <span className="text-primary">{children}</span>,
};

const alreadyHaveAccountMarkup: { link: InlineMarkupRenderer } = {
	link: ({ children }) => (
		<Link
			className="text-foreground decoration-primary/50 hover:text-primary inline-flex min-h-10 items-center font-bold underline underline-offset-4 sm:min-h-0"
			to="/auth/login"
		>
			{children}
		</Link>
	),
};

export default function RegisterPage() {
	usePageTitle(m.app_create_account());
	useSpatialNavigation();
	const navigate = useNavigate();
	const registerMutation = useRegister();
	const { hint, formProps } = useNativeValidationHint();
	const [showPassword, setShowPassword] = useState(false);
	const fieldErrors = getSdkFieldErrors(registerMutation.error);
	const hasFieldErrors = Boolean(fieldErrors.username ?? fieldErrors.email ?? fieldErrors.password);

	const submitRegistration = async (values: { username: string; email: string; password: string }) => {
		try {
			await registerMutation.mutateAsync(values);
			await navigate({ to: "/auth/login" });
		} catch {
			// The mutation state is rendered in the shared error surface below.
		}
	};

	const handleRegister = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (registerMutation.isPending) return;
		const formData = new FormData(event.currentTarget);
		detach(
			submitRegistration({
				username: getFormValue(formData, "username"),
				email: getFormValue(formData, "email"),
				password: getFormValue(formData, "password"),
			}),
		);
	};

	return (
		<AuthPageShell
			width="xl"
			backdrop={
				<div className="pointer-events-none absolute inset-0 overflow-hidden">
					<div className="absolute top-[20%] right-[-10%] size-125 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_12%,transparent)_0%,transparent_70%)]" />
					<div className="absolute bottom-[-20%] left-[10%] size-100 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--secondary)_12%,transparent)_0%,transparent_70%)]" />
				</div>
			}
			topSlot={
				<Link to="/" className="absolute top-5 left-5 z-10 rounded-md p-1">
					<Logo className="w-52" />
				</Link>
			}
		>
			<SimpleAnimation direction="up" duration={260}>
				<AuthCard
					title={<ParaglideMessage message={m.auth_join_brand} markup={joinBrandMarkup} />}
					subtitle={m.auth_create_system_profile()}
				>
					<form onSubmit={handleRegister} {...formProps} className="mt-10 flex flex-col gap-6" name="register" autoComplete="on">
						{registerMutation.isError && !hasFieldErrors && (
							<AppErrorState title={m.auth_registration_error()} error={registerMutation.error} />
						)}
						<FormValidationHint hint={hint} />
						<FieldGroup>
							<div className="grid gap-5 md:grid-cols-2">
								<Field data-invalid={Boolean(fieldErrors.username)}>
									<Label htmlFor="register-username">{m.auth_username()}</Label>
									<InputGroup>
										<InputGroupAddon>
											<IdCard className="size-4" aria-hidden="true" />
										</InputGroupAddon>
										<InputGroupInput
											id="register-username"
											name="username"
											autoComplete="username"
											required
											minLength={3}
											placeholder={m.admin_users_user_word()}
											{...fieldErrorProps(fieldErrors.username, "register-username-error")}
										/>
									</InputGroup>
									<FormFieldError id="register-username-error" error={fieldErrors.username} />
								</Field>
								<Field data-invalid={Boolean(fieldErrors.email)}>
									<Label htmlFor="register-email">{m.auth_email_address()}</Label>
									<InputGroup>
										<InputGroupAddon>
											<Mail className="size-4" aria-hidden="true" />
										</InputGroupAddon>
										<InputGroupInput
											id="register-email"
											name="email"
											type="email"
											autoComplete="email"
											required
											placeholder={m.auth_email_address()}
											{...fieldErrorProps(fieldErrors.email, "register-email-error")}
										/>
									</InputGroup>
									<FormFieldError id="register-email-error" error={fieldErrors.email} />
								</Field>
							</div>
							<Field data-invalid={Boolean(fieldErrors.password)}>
								<Label htmlFor="register-password">{m.app_password()}</Label>
								<InputGroup>
									<InputGroupAddon>
										<Lock className="size-4" aria-hidden="true" />
									</InputGroupAddon>
									<InputGroupInput
										id="register-password"
										name="password"
										type={showPassword ? "text" : "password"}
										autoComplete="new-password"
										required
										minLength={PASSWORD_MIN_LENGTH}
										aria-describedby={fieldErrors.password ? "register-password-error" : "register-password-description"}
										{...fieldErrorProps(fieldErrors.password, "register-password-error")}
										placeholder={m.app_password()}
									/>
									<InputGroupButton
										type="button"
										size="icon-sm"
										aria-label={showPassword ? m.auth_hide_password() : m.auth_show_password()}
										aria-pressed={showPassword}
										onClick={() => setShowPassword((visible) => !visible)}
									>
										{showPassword ? m.auth_hide() : m.auth_show()}
									</InputGroupButton>
								</InputGroup>
								<FormFieldError id="register-password-error" error={fieldErrors.password} />
								<FieldDescription id="register-password-description">
									{m.auth_min_password_length({ MIN_PASSWORD_LENGTH: PASSWORD_MIN_LENGTH })}
								</FieldDescription>
							</Field>
						</FieldGroup>

						<AsyncButton
							type="submit"
							className="mt-2 w-full rounded-2xl py-5 font-black tracking-widest uppercase"
							isPending={registerMutation.isPending}
							pendingLabel={m.auth_register_pending()}
						>
							{m.auth_register_submit()}
							<ArrowRight data-icon="inline-end" className="size-4" aria-hidden="true" />
						</AsyncButton>

						<p className="text-muted-foreground text-center text-xs font-medium">
							<ParaglideMessage message={m.auth_already_have_account_login} markup={alreadyHaveAccountMarkup} />
						</p>
					</form>
				</AuthCard>
			</SimpleAnimation>
		</AuthPageShell>
	);
}
