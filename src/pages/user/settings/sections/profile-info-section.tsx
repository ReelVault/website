import { isValidProfilePin, PROFILE_PIN_MAX_LENGTH } from "@reelvault/sdk/common/profile.constants";
import { KeyRound, ShieldCheck, User } from "lucide-react";
import type React from "react";
import { useState } from "react";

import { useProfilePinStatus, useUpdateProfile, useUploadProfileAvatar } from "@/client/hooks/use-profiles";
import { getSdkFieldErrors } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { FormFieldError } from "@/components/form-field-error";
import { ProfilePolicySelect } from "@/components/profile-policy-select";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { detach } from "@/lib/detach";
import { AvatarPicker } from "@/pages/user/components/user-avatar";
import { m } from "@/paraglide/messages";
import { fieldErrorProps } from "@/utils/form-utils";

import { SettingsFormFooter } from "../components/settings-form-footer";

interface ProfileInfoSectionProps {
	profile: {
		id: string;
		name: string;
		avatarUrl?: string | null;
		policyId?: string | null;
	};
}

export function ProfileInfoSection({ profile }: ProfileInfoSectionProps) {
	const updateProfile = useUpdateProfile();
	const uploadAvatar = useUploadProfileAvatar();
	const pinStatus = useProfilePinStatus(profile.id);

	const [name, setName] = useState(profile.name);
	const [pin, setPin] = useState("");
	const [fieldErrors, setFieldErrors] = useState<{ name?: string; pin?: string }>({});
	const storedPolicyId = profile.policyId ?? null;
	const [policyId, setPolicyId] = useState(storedPolicyId);

	// Adopt a changed profile name or policy while rendering (React's documented
	// "adjust state when props change" pattern).
	const [lastSynced, setLastSynced] = useState({ name: profile.name, policyId: storedPolicyId });
	if (profile.name !== lastSynced.name || storedPolicyId !== lastSynced.policyId) {
		setLastSynced({ name: profile.name, policyId: storedPolicyId });
		setName(profile.name);
		setPolicyId(storedPolicyId);
	}

	const isPinValid = isValidProfilePin(pin);
	const policyChanged = policyId !== storedPolicyId;
	const hasChanges = Boolean(name.trim() && (name.trim() !== profile.name || isPinValid || policyChanged));
	// An invalid PIN would be silently dropped on submit — block the button until
	// the user completes or clears it.
	const hasPartialPin = pin.length > 0 && !isPinValid;

	const submitProfile = async () => {
		setFieldErrors({});
		try {
			await updateProfile.mutateAsync({
				id: profile.id,
				data: { name: name.trim(), ...(isPinValid ? { pin } : {}), ...(policyChanged ? { policyId } : {}) },
			});
			setPin("");
		} catch (error) {
			const details = getSdkFieldErrors(error);
			if (details.name || details.pin) setFieldErrors({ name: details.name, pin: details.pin });
		}
	};

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!hasChanges || updateProfile.isPending) return;

		detach(submitProfile());
	};

	const removePin = async () => {
		await updateProfile.mutateAsync({ id: profile.id, data: { pin: null } });
		await pinStatus.refetch();
	};

	const handleAvatarSave = async (avatarUrl: string) => {
		if (updateProfile.isPending) return;

		await updateProfile.mutateAsync({ id: profile.id, data: { avatarUrl } });
	};

	const handleAvatarUpload = async (file: File) => {
		const result = await uploadAvatar.mutateAsync({ profileId: profile.id, file });

		return result.avatarUrl;
	};

	return (
		<form onSubmit={handleSubmit} className="cinema-surface overflow-hidden p-5 sm:p-8">
			<div className="flex flex-col gap-12">
				<div className="flex flex-col items-center gap-10 sm:flex-row">
					<AvatarPicker currentAvatar={profile.avatarUrl ?? undefined} onSave={handleAvatarSave} onUpload={handleAvatarUpload} />
					<div className="text-center sm:text-left">
						<p className="font-heading text-2xl font-bold tracking-tight">{profile.name}</p>
						<p className="text-muted-foreground mt-2 flex items-center justify-center gap-2 text-xs font-medium sm:justify-start">
							<ShieldCheck aria-hidden="true" className="text-primary size-4" />
							{m.user_active_profile()}
						</p>
						<p className="text-muted-foreground mt-4 max-w-md text-sm leading-relaxed">{m.user_profile_avatar_hint()}</p>
					</div>
				</div>

				<div className="grid gap-8 2xl:grid-cols-3">
					<Field className="gap-3" data-invalid={Boolean(fieldErrors.name)}>
						<FieldLabel htmlFor="profile-name">{m.user_display_name()}</FieldLabel>
						<InputGroup>
							<InputGroupAddon>
								<User className="size-4" aria-hidden="true" />
							</InputGroupAddon>
							<InputGroupInput
								id="profile-name"
								name="profile-name"
								type="text"
								autoComplete="nickname"
								value={name}
								{...fieldErrorProps(fieldErrors.name, "profile-name-error")}
								onChange={(event) => {
									setName(event.target.value);
									setFieldErrors((current) => ({ ...current, name: undefined }));
								}}
							/>
						</InputGroup>
						<FormFieldError id="profile-name-error" error={fieldErrors.name} />
					</Field>
					<ProfilePolicySelect
						id="profile-info-policy"
						value={policyId}
						onChange={setPolicyId}
						disabled={updateProfile.isPending}
						className="max-w-none"
					/>
					<Field className="gap-3" data-invalid={Boolean(fieldErrors.pin)}>
						<FieldLabel htmlFor="profile-pin">{m.user_new_pin_optional()}</FieldLabel>
						<InputGroup>
							<InputGroupAddon>
								<KeyRound className="size-4" aria-hidden="true" />
							</InputGroupAddon>
							<InputGroupInput
								id="profile-pin"
								name="profile-pin"
								type="password"
								inputMode="numeric"
								autoComplete="new-password"
								maxLength={PROFILE_PIN_MAX_LENGTH}
								value={pin}
								{...fieldErrorProps(fieldErrors.pin, "profile-pin-error")}
								onChange={(event) => {
									setPin(event.target.value.replace(/\D/g, ""));
									setFieldErrors((current) => ({ ...current, pin: undefined }));
								}}
								placeholder={m.admin_users_pin_keep_empty()}
							/>
						</InputGroup>
						<FieldDescription>{m.auth_enter_pin_range()}</FieldDescription>
						<FormFieldError id="profile-pin-error" error={fieldErrors.pin} />
						{pinStatus.data?.hasPin && (
							<ConfirmAction
								trigger={
									<Button type="button" variant="outline" size="sm" className="self-start" disabled={updateProfile.isPending}>
										{m.user_remove_pin()}
									</Button>
								}
								title={m.user_remove_pin_confirm()}
								description={m.user_remove_pin_description()}
								confirmLabel={m.user_remove_pin()}
								onConfirm={removePin}
							/>
						)}
						{hasPartialPin && (
							<p role="alert" aria-live="polite" className="text-destructive text-xs">
								{m.auth_enter_pin_range()}
							</p>
						)}
					</Field>
				</div>
			</div>

			<SettingsFormFooter>
				<AsyncButton
					type="submit"
					disabled={!hasChanges || hasPartialPin}
					isPending={updateProfile.isPending}
					pendingLabel={m.common_saving_dots()}
					className="min-h-11 px-6"
				>
					{m.admin_users_save_profile()}
				</AsyncButton>
			</SettingsFormFooter>
		</form>
	);
}
