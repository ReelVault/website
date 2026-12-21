import { isValidProfilePin } from "@reelvault/sdk/common/profile.constants";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

import { useCreateProfile, useProfiles } from "@/client/hooks/use-profiles";
import { getSdkErrorMessage, getSdkFieldErrors } from "@/client/sdk-error-message";
import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { ProfilePolicySelect } from "@/components/profile-policy-select";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { AVATAR_SEEDS, AVATAR_STYLES, buildDicebearAvatarUrl } from "../profiles/components/avatar-picker-constants";
import { ProfileAvatarPreview } from "../profiles/components/profile-avatar-preview";
import { ProfileAvatarSelector } from "../profiles/components/profile-avatar-selector";
import { ProfileFormInputs } from "../profiles/components/profile-form-inputs";

export default function CreateProfilePage() {
	usePageTitle(m.auth_new_profile());
	const { redirect } = useSearch({ from: "/auth/create-profile" });
	const navigate = useNavigate();
	const profilesSearch = redirect ? { redirect } : {};

	const [name, setName] = useState("");
	const [pin, setPin] = useState("");
	const [policyId, setPolicyId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [fieldErrors, setFieldErrors] = useState<{ name?: string; pin?: string }>({});

	const createProfileMutation = useCreateProfile();
	const { profiles } = useProfiles();
	const [copyFromProfileId, setCopyFromProfileId] = useState<string | null>(null);

	const [activeStyle, setActiveStyle] = useState(AVATAR_STYLES[0]?.id ?? "adventurer-neutral");
	const [activeSeed, setActiveSeed] = useState(AVATAR_SEEDS[0] ?? "Jameson");

	const selectedAvatar = buildDicebearAvatarUrl(activeStyle, activeSeed);

	const submitProfile = async () => {
		setError(null);
		setFieldErrors({});

		try {
			await createProfileMutation.mutateAsync({
				name: name.trim(),
				avatarUrl: selectedAvatar,
				pin: pin || undefined,
				...(policyId ? { policyId } : {}),
				copyPreferencesFromProfileId: copyFromProfileId ?? undefined,
			});
			await navigate({ to: "/auth/profiles", search: profilesSearch });
		} catch (submitError) {
			const serverErrors = getSdkFieldErrors(submitError);
			const mapped = { name: serverErrors.name, pin: serverErrors.pin };
			setFieldErrors(mapped);
			if (!(mapped.name || mapped.pin)) setError(getSdkErrorMessage(submitError) ?? m.auth_failed_to_create_profile());
		}
	};

	const handleSubmit = (e: React.SubmitEvent) => {
		e.preventDefault();
		if (createProfileMutation.isPending) return;

		if (!name.trim()) {
			setError(m.auth_profile_name_required());

			return;
		}

		// The server accepts 4–8 digits; checking here names the problem before the round trip.
		if (pin && !isValidProfilePin(pin)) {
			setError(m.auth_enter_pin_range());

			return;
		}

		detach(submitProfile());
	};

	const randomizeAvatar = () => {
		setActiveStyle(AVATAR_STYLES[Math.floor(Math.random() * AVATAR_STYLES.length)]?.id ?? "adventurer-neutral");
		setActiveSeed(AVATAR_SEEDS[Math.floor(Math.random() * AVATAR_SEEDS.length)] ?? "Jameson");
	};

	return (
		<main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
			<Link
				to="/auth/profiles"
				search={profilesSearch}
				className="text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-2 text-sm transition-colors"
			>
				<ArrowLeft className="size-4" aria-hidden="true" />
				{m.common_back()}
			</Link>

			<header className="flex flex-col gap-3">
				<p className="cinema-kicker">{m.auth_personalization_label()}</p>
				<h1 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">{m.auth_new_profile()}</h1>
			</header>

			<form onSubmit={handleSubmit} className="flex flex-col gap-8">
				<div className="flex min-w-0 flex-col gap-8 md:flex-row">
					<div className="flex min-w-0 flex-col items-center gap-6 md:w-1/3">
						<ProfileAvatarPreview avatarUrl={selectedAvatar} onRandomize={randomizeAvatar} />
						<ProfileFormInputs
							name={name}
							pin={pin}
							errors={fieldErrors}
							onNameChange={(val) => {
								setName(val);
								setError(null);
								setFieldErrors((current) => ({ ...current, name: undefined }));
							}}
							onPinChange={(value) => {
								setPin(value);
								setError(null);
								setFieldErrors((current) => ({ ...current, pin: undefined }));
							}}
						/>
						<ProfilePolicySelect
							id="create-profile-policy"
							value={policyId}
							onChange={setPolicyId}
							disabled={createProfileMutation.isPending}
						/>
					</div>

					<ProfileAvatarSelector
						activeStyle={activeStyle}
						activeSeed={activeSeed}
						onSelectStyle={setActiveStyle}
						onSelectSeed={setActiveSeed}
					/>
				</div>

				{error && <AppErrorState title={m.auth_failed_to_create_profile_short()} description={error} />}

				{/* Footer: copy-from on the left, save on the right; stacked on phones */}
				<div className="border-border flex flex-col gap-6 border-t pt-8 sm:flex-row sm:items-end sm:justify-between">
					{profiles.length > 0 && (
						<div className="flex flex-col gap-2 sm:w-72">
							<Label tone="muted" size="xs">
								{m.profile_copy_from_profile()}
							</Label>
							<Select value={copyFromProfileId} onValueChange={(value) => setCopyFromProfileId(value)}>
								<SelectTrigger aria-label={m.profile_copy_from_profile()} className="w-full">
									<SelectValue placeholder={m.profile_copy_none()} />
								</SelectTrigger>
								<SelectContent>
									{profiles.map((profile) => (
										<SelectItem key={profile.id} value={profile.id}>
											{profile.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					)}

					<AsyncButton
						type="submit"
						isPending={createProfileMutation.isPending}
						pendingLabel={m.admin_users_creating_profile()}
						disabled={!name.trim()}
						className="h-12 w-full rounded-xl text-base font-semibold sm:ml-auto sm:w-auto sm:px-8"
					>
						{m.admin_users_save_profile()}
					</AsyncButton>
				</div>
			</form>
		</main>
	);
}
