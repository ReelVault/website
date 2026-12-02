import type React from "react";
import type { ReactNode } from "react";
import { AppErrorState } from "@/components/app-states";
import { m } from "@/paraglide/messages";
import { SetupStepAccount } from "./components/setup-step-account";
import { SetupStepLibraries } from "./components/setup-step-libraries";
import { SetupStepPlugins } from "./components/setup-step-plugins";
import { SetupStepProfile } from "./components/setup-step-profile";
import { SetupStepSummary } from "./components/setup-step-summary";
import { SetupStepToken } from "./components/setup-step-token";
import type { SetupFieldErrors, SetupForm } from "./setup-helpers";
import type { SetupStepId } from "./setup-steps";

export function SetupStepView({
	stepId,
	isInputStep,
	form,
	fieldErrors,
	setupIsError,
	setupErrorDescription,
	profileIsError,
	profileError,
	tokenRequired,
	profileName,
	profiles,
	onUpdate,
	onProfileNameChange,
	onSubmitForm,
	footer,
}: {
	stepId: SetupStepId;
	isInputStep: boolean;
	form: SetupForm;
	fieldErrors: SetupFieldErrors;
	setupIsError: boolean;
	setupErrorDescription: string;
	profileIsError: boolean;
	profileError: Error | null;
	tokenRequired: boolean;
	profileName: string;
	profiles: ReadonlyArray<{ name: string }>;
	onUpdate: (field: keyof SetupForm, value: string) => void;
	onProfileNameChange: (value: string) => void;
	onSubmitForm: (event: React.SubmitEvent<HTMLFormElement>) => void;
	footer: ReactNode;
}) {
	if (!isInputStep) {
		return (
			<div className="flex flex-col gap-8">
				{stepId === "plugins" && <SetupStepPlugins />}

				{stepId === "libraries" && <SetupStepLibraries />}

				{footer}
			</div>
		);
	}

	return (
		<form onSubmit={onSubmitForm} noValidate className="flex flex-col gap-8">
			{setupIsError && <AppErrorState title={m.setup_failed_to_configure()} description={setupErrorDescription} />}

			{profileIsError && <AppErrorState title={m.auth_failed_to_create_profile_short()} error={profileError} />}

			{stepId === "token" && (
				<SetupStepToken value={form.setupToken} onChange={(val) => onUpdate("setupToken", val)} error={fieldErrors.setupToken} />
			)}

			{stepId === "account" && (
				<SetupStepAccount
					name={form.name}
					email={form.email}
					password={form.password}
					confirmPassword={form.confirmPassword}
					errors={fieldErrors}
					onUpdate={onUpdate}
				/>
			)}

			{stepId === "confirm" && (
				<SetupStepSummary showToken={tokenRequired} setupToken={form.setupToken} name={form.name} email={form.email} />
			)}

			{stepId === "profile" && (
				<SetupStepProfile
					name={profileName.trim() === "" ? (profiles[0]?.name ?? form.name) : profileName}
					error={fieldErrors.name}
					onNameChange={onProfileNameChange}
				/>
			)}

			{footer}
		</form>
	);
}
