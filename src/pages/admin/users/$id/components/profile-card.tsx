import type { AdminUpdateUserProfile, UpdateProfile } from "@reelvault/sdk";
import { Key, Lock, Pencil, Trash2, Unlock } from "lucide-react";
import { useState } from "react";
import type { AdminProfileWithPolicy } from "@/client/hooks/use-admin-users";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { CopyIcon } from "@/components/copy-icon";
import { ProfileKidsToggle } from "@/components/profile-kids-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { buildUpdatePolicy, isInvalidPolicy, policyFromProfile } from "@/pages/auth/profiles/components/profile-policy.utils";
import { ProfilePolicyFields } from "@/pages/auth/profiles/components/profile-policy-fields";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { formatDateTime } from "@/utils/format-utils";
import { ProfilePreferencesEditor } from "./profile-preferences-editor";

interface ProfileCardProps {
	userId: string;
	profile: AdminProfileWithPolicy;
	onSave: (input: { profileId: string; body: AdminUpdateUserProfile }) => Promise<unknown>;
	onDelete: (profileId: string) => Promise<unknown>;
	disabled: boolean;
	isSaving: boolean;
}

export function ProfileCard({ userId, profile, onSave, onDelete, disabled, isSaving }: ProfileCardProps) {
	// react-doctor-disable-next-line react-doctor/no-derived-useState -- intentional initial state for form editing
	const [form, setForm] = useState({ name: profile.name, pin: "", kids: profile.kids ?? false, policy: policyFromProfile(profile) });
	const [preferencesOpen, setPreferencesOpen] = useState(false);
	const { hasCopied, copy } = useCopyToClipboard();

	const { name, pin, kids, policy } = form;
	const trimmedName = name.trim();
	const kidsChanged = kids !== (profile.kids ?? false);
	const policyUpdate = buildUpdatePolicy(policyFromProfile(profile), policy);
	const policyChanged = Object.keys(policyUpdate).length > 0;
	const invalidPolicy = isInvalidPolicy(policy);
	const save = () => {
		if (!trimmedName || invalidPolicy) return;

		const body: UpdateProfile = {
			...(trimmedName !== profile.name ? { name: trimmedName } : {}),
			...(pin ? { pin } : {}),
			...(kidsChanged ? { kids } : {}),
			...policyUpdate,
		};
		detach(async () => {
			if (Object.keys(body).length > 0) await onSave({ profileId: profile.id, body });

			setForm((current) => ({ ...current, pin: "" }));
		});
	};
	const remove = () => onDelete(profile.id);

	return (
		<section className="border-border bg-card flex flex-col gap-5 rounded-lg border p-4 sm:p-6">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-center gap-3.5">
					<Avatar className="size-11">
						{profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt={profile.name} />}
						<AvatarFallback>{profile.name.slice(0, 2)}</AvatarFallback>
					</Avatar>
					<div className="flex flex-col gap-1">
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="text-xl font-bold">{profile.name}</h2>
							<Badge tone="muted" variant="outline" font="mono">
								<span>{m.common_short_id({ id: profile.id.slice(0, 8) })}</span>
								<button
									type="button"
									onClick={() => detach(() => copy(profile.id, m.admin_users_copy_profile_id()))}
									className="text-muted-foreground hover:text-foreground -m-3.5 p-3.5 sm:m-0 sm:p-0"
									aria-label={m.admin_users_copy_profile_id()}
								>
									<CopyIcon copied={hasCopied} className="size-3" copiedClassName="text-primary" />
								</button>
							</Badge>
							<Badge variant={profile.hasPin ? "secondary" : "outline"} size="sm">
								{profile.hasPin ? <Lock className="text-warning size-3" /> : <Unlock className="text-muted-foreground size-3" />}
								<span>{profile.hasPin ? m.admin_users_profile_has_pin() : m.admin_users_no_pin()}</span>
							</Badge>
						</div>
						<div className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
							{profile.createdAt && (
								<span>
									{m.common_created_label()} {formatDateTime(profile.createdAt)}
								</span>
							)}
							{profile.updatedAt && <span>{m.common_updated_with_date({ date: formatDateTime(profile.updatedAt) })}</span>}
						</div>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<Button size="sm" variant="outline" onClick={() => setPreferencesOpen((open) => !open)}>
						{m.admin_users_preferences()}
					</Button>
					<ConfirmAction
						trigger={
							<Button variant="destructive" size="sm" disabled={disabled}>
								<Trash2 className="size-4" /> {m.common_delete()}
							</Button>
						}
						title={m.user_delete_profile_confirm({ profileName: profile.name })}
						description={m.admin_users_profile_delete_warning()}
						confirmLabel={m.admin_users_delete_profile()}
						onConfirm={remove}
					/>
				</div>
			</div>
			<div className="grid gap-4 md:grid-cols-2">
				<Field>
					<Label htmlFor={`profile-name-${profile.id}`}>{m.admin_users_profile_name_label()}</Label>
					<Input
						id={`profile-name-${profile.id}`}
						name="profile-name"
						autoComplete="nickname"
						aria-label={m.admin_users_profile_name_label()}
						value={name}
						onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
						maxLength={100}
					/>
				</Field>
				<Field>
					<Label htmlFor={`profile-pin-${profile.id}`} className="flex items-center">
						<Key className="size-3.5" />
						{m.admin_users_new_pin()}
					</Label>
					<Input
						id={`profile-pin-${profile.id}`}
						name="profile-pin"
						aria-label={m.admin_users_new_pin()}
						value={pin}
						onChange={(event) => setForm((current) => ({ ...current, pin: event.target.value }))}
						type="password"
						inputMode="numeric"
						autoComplete="new-password"
						minLength={4}
						maxLength={32}
						placeholder={m.admin_users_pin_keep_empty()}
					/>
				</Field>
				<ProfileKidsToggle
					id={`profile-kids-${profile.id}`}
					checked={kids}
					onChange={(checked) => setForm((current) => ({ ...current, kids: checked }))}
				/>
			</div>
			<ProfilePolicyFields
				idPrefix={`profile-policy-${profile.id}`}
				value={policy}
				onChange={(nextPolicy) => setForm((current) => ({ ...current, policy: nextPolicy }))}
				disabled={disabled || isSaving}
			/>
			<AsyncButton
				isPending={isSaving}
				disabled={disabled || invalidPolicy || !trimmedName || (trimmedName === profile.name && !pin && !kidsChanged && !policyChanged)}
				pendingLabel={m.common_saving_dots()}
				onClick={save}
			>
				<Pencil className="size-4" />
				{m.admin_users_save_profile()}
			</AsyncButton>
			{preferencesOpen && (
				<div className="border-border bg-muted/20 flex flex-col gap-3 rounded-lg border p-4">
					<h3 className="text-sm font-semibold">{m.admin_users_playback_prefs()}</h3>
					<ProfilePreferencesEditor userId={userId} profileId={profile.id} />
				</div>
			)}
		</section>
	);
}
