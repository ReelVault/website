import { PASSWORD_MIN_LENGTH } from "@reelvault/sdk/common/auth.constants";
import { isValidEmail } from "@reelvault/sdk/common/email";
import type { QueryClient } from "@tanstack/react-query";

import type { useCreateProfile, useUpdateProfile } from "@/client/hooks/use-profiles";
import { profilesQueryOptions } from "@/client/hooks/use-profiles";
import type { useCreateAdmin } from "@/client/hooks/use-setup";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { m } from "@/paraglide/messages";

import type { SetupStepId } from "./setup-steps";

export interface SetupForm {
	setupToken: string;
	name: string;
	email: string;
	password: string;
	confirmPassword: string;
}

export type SetupFieldErrors = Partial<Record<keyof SetupForm, string>>;
interface ProfileLike {
	id: string;
	name: string;
}

type SetupMutation = ReturnType<typeof useCreateAdmin>;
type CreateProfileMutation = ReturnType<typeof useCreateProfile>["mutateAsync"];
type UpdateProfileMutation = ReturnType<typeof useUpdateProfile>["mutateAsync"];

export function validateStep(
	stepId: SetupStepId,
	form: SetupForm,
	profileName: string,
	profileCreated: boolean,
	profiles: readonly ProfileLike[],
): SetupFieldErrors {
	const errors: SetupFieldErrors = {};

	if (stepId === "token" && !form.setupToken.trim()) {
		errors.setupToken = m.setup_token_required();
	}

	if (stepId === "account") {
		if (!form.name.trim()) errors.name = m.setup_name_required();

		if (!form.email.trim()) errors.email = m.setup_email_required();
		else if (!isValidEmail(form.email.trim())) errors.email = m.form_validation_email();

		if (form.password.length < PASSWORD_MIN_LENGTH) errors.password = m.setup_password_min_length();

		if (form.password !== form.confirmPassword) errors.confirmPassword = m.setup_passwords_must_match();
	}

	if (stepId === "profile" && !profileCreated && !profileName.trim() && !profiles[0] && !form.name.trim()) {
		errors.name = m.setup_profile_name_required();
	}

	return errors;
}

/** Admin-backed steps render outside the wizard form: their dialogs use portals. */
export function isInputStepFor(stepId: SetupStepId): boolean {
	return stepId === "token" || stepId === "account" || stepId === "confirm" || stepId === "profile";
}

export function primaryActionLabel(stepId: SetupStepId, isLastStep: boolean, hasProfile: boolean): string {
	if (stepId === "confirm") return m.app_create_account();

	if (stepId === "profile") return hasProfile ? m.setup_profile_save() : m.setup_profile_create();

	if (isLastStep) return m.setup_finish();

	return m.common_next();
}

export function mutationErrorDescription(setupMutation: SetupMutation, tokenRequired: boolean): string {
	if (setupMutation.isError) {
		return getSdkErrorMessage(setupMutation.error) ?? (tokenRequired ? m.setup_check_token_hint() : m.setup_review_details_hint());
	}

	return tokenRequired ? m.setup_check_token_hint() : m.setup_review_details_hint();
}

interface SubmitProfileArgs {
	submittingRef: { current: boolean };
	queryClient: QueryClient;
	profiles: readonly ProfileLike[];
	profileName: string;
	fallbackName: string;
	createProfile: CreateProfileMutation;
	updateProfile: UpdateProfileMutation;
	onCreated: () => void;
}

/** Owns the guarded async profile work so the wizard component has no try/finally bailout. */
export async function submitProfile({
	submittingRef,
	queryClient,
	profiles,
	profileName,
	fallbackName,
	createProfile,
	updateProfile,
	onCreated,
}: SubmitProfileArgs): Promise<void> {
	submittingRef.current = true;
	try {
		const loaded = await queryClient.query({ ...profilesQueryOptions(), staleTime: "static" });
		const existing = loaded[0] ?? profiles[0];
		const typedName = profileName.trim();
		const name = typedName === "" ? (existing?.name ?? fallbackName.trim()) : typedName;
		if (existing) {
			await updateProfile({ id: existing.id, data: { name } });
		} else {
			await createProfile({ name });
		}
		onCreated();
	} finally {
		submittingRef.current = false;
	}
}
