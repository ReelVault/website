import type { AdminUpdateUserProfile, AdminUserProfile, UpdateProfile } from "@reelvault/sdk";
import { isValidProfilePin, PROFILE_PIN_MAX_LENGTH, PROFILE_PIN_MIN_LENGTH } from "@reelvault/sdk/common/profile.constants";
import { Key, Lock, Pencil, Trash2, Unlock } from "lucide-react";
import { useState } from "react";

import { useAdminDeleteProfilePreview } from "@/client/hooks/use-admin-delete-preview";
import { getSdkFieldErrors } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { CopyIcon } from "@/components/copy-icon";
import { FormFieldError } from "@/components/form-field-error";
import { ProfilePolicySelect } from "@/components/profile-policy-select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { fieldErrorProps } from "@/utils/form-utils";
import { formatDateTime } from "@/utils/format-utils";

import { DeleteImpactSummary } from "../../components/delete-impact-summary";
import { ProfilePreferencesEditor } from "./profile-preferences-editor";

interface ProfileCardProps {
	userId: string;
	profile: AdminUserProfile;
	onSave: (input: { profileId: string; body: AdminUpdateUserProfile }) => Promise<unknown>;
	onDelete: (profileId: string) => Promise<unknown>;
	disabled: boolean;
	isSaving: boolean;
}

function ProfileCardFields({
	profileId,
	name,
	pin,
	policyId,
	fieldErrors,
	pinError,
	disabled,
	onNameChange,
	onPinChange,
	onPinBlur,
	onPolicyChange,
}: {
	profileId: string;
	name: string;
	pin: string;
	policyId: string | null;
	fieldErrors: { name?: string; pin?: string };
	pinError?: string;
	disabled: boolean;
	onNameChange: (name: string) => void;
	onPinChange: (pin: string) => void;
	onPinBlur: () => void;
	onPolicyChange: (policyId: string | null) => void;
}) {
	return (
		<div className="grid gap-4 md:grid-cols-2">
			<Field data-invalid={Boolean(fieldErrors.name)}>
				<Label htmlFor={`profile-name-${profileId}`}>{m.admin_users_profile_name_label()}</Label>
				<Input
					id={`profile-name-${profileId}`}
					name="profile-name"
					autoComplete="nickname"
					aria-label={m.admin_users_profile_name_label()}
					value={name}
					{...fieldErrorProps(fieldErrors.name, `profile-name-${profileId}-error`)}
					onChange={(event) => onNameChange(event.target.value)}
					maxLength={100}
				/>
				<FormFieldError id={`profile-name-${profileId}-error`} error={fieldErrors.name} />
			</Field>
			<Field data-invalid={Boolean(pinError)}>
				<Label htmlFor={`profile-pin-${profileId}`} className="flex items-center">
					<Key className="size-3.5" />
					{m.admin_users_new_pin()}
				</Label>
				<Input
					id={`profile-pin-${profileId}`}
					name="profile-pin"
					aria-label={m.admin_users_new_pin()}
					value={pin}
					onChange={(event) => onPinChange(event.target.value.replace(/\D/g, ""))}
					onBlur={onPinBlur}
					type="password"
					inputMode="numeric"
					autoComplete="new-password"
					minLength={PROFILE_PIN_MIN_LENGTH}
					maxLength={PROFILE_PIN_MAX_LENGTH}
					placeholder={m.admin_users_pin_keep_empty()}
					{...fieldErrorProps(pinError, `profile-pin-${profileId}-error`)}
				/>
				<FormFieldError id={`profile-pin-${profileId}-error`} error={pinError} />
			</Field>
			<ProfilePolicySelect id={`profile-policy-${profileId}`} value={policyId} onChange={onPolicyChange} disabled={disabled} />
		</div>
	);
}

function ProfileCardHeader({
	profile,
	disabled,
	onDelete,
	deleteOpen,
	onDeleteOpenChange,
	previewQuery,
	onTogglePreferences,
}: {
	profile: AdminUserProfile;
	disabled: boolean;
	onDelete: () => Promise<unknown>;
	deleteOpen: boolean;
	onDeleteOpenChange: (open: boolean) => void;
	previewQuery: ReturnType<typeof useAdminDeleteProfilePreview>;
	onTogglePreferences: () => void;
}) {
	const { hasCopied, copy } = useCopyToClipboard();
	const canConfirm = previewQuery.data !== undefined && !previewQuery.isFetching && !previewQuery.isPending;

	return (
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
				<Button size="sm" variant="outline" onClick={onTogglePreferences}>
					{m.admin_users_preferences()}
				</Button>
				<ConfirmAction
					trigger={
						<Button variant="destructive" size="sm" disabled={disabled}>
							<Trash2 className="size-4" /> {m.common_delete()}
						</Button>
					}
					title={m.user_delete_profile_confirm({ profileName: profile.name })}
					description={
						<>
							<p>{m.admin_users_profile_delete_warning()}</p>
							<DeleteImpactSummary
								impact={previewQuery.data}
								isLoading={previewQuery.isLoading || previewQuery.isPending}
								error={previewQuery.error}
								onRetry={() => detach(previewQuery.refetch())}
							/>
						</>
					}
					confirmLabel={m.admin_users_delete_profile()}
					confirmDisabled={!canConfirm}
					open={deleteOpen}
					onOpenChange={onDeleteOpenChange}
					onConfirm={onDelete}
				/>
			</div>
		</div>
	);
}

function profileUpdateBody(profile: AdminUserProfile, name: string, pin: string, policyId: string | null): UpdateProfile {
	const body: UpdateProfile = {};
	if (name !== profile.name) body.name = name;
	if (pin !== "") body.pin = pin;
	if (policyId !== (profile.policyId ?? null)) body.policyId = policyId;

	return body;
}

function hasProfileChanges(profile: AdminUserProfile, name: string, pin: string, policyId: string | null): boolean {
	return name !== "" && (name !== profile.name || pin !== "" || policyId !== (profile.policyId ?? null));
}

export function ProfileCard({ userId, profile, onSave, onDelete, disabled, isSaving }: ProfileCardProps) {
	// react-doctor-disable-next-line react-doctor/no-derived-useState -- intentional initial state for form editing
	const [form, setForm] = useState({ name: profile.name, pin: "", policyId: profile.policyId ?? null });
	const [preferencesOpen, setPreferencesOpen] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const previewQuery = useAdminDeleteProfilePreview(userId, deleteOpen ? profile.id : null);
	const [pinTouched, setPinTouched] = useState(false);
	const [fieldErrors, setFieldErrors] = useState<{ name?: string; pin?: string }>({});
	const { name, pin, policyId } = form;
	const trimmedName = name.trim();
	const pinInvalid = pin !== "" && !isValidProfilePin(pin);
	const pinError = fieldErrors.pin ?? (pinTouched && pinInvalid ? m.auth_enter_pin_range() : undefined);
	const save = () => {
		if (!trimmedName || pinInvalid) return;

		const body = profileUpdateBody(profile, trimmedName, pin, policyId);
		detach(async () => {
			try {
				if (Object.keys(body).length > 0) await onSave({ profileId: profile.id, body });
				setFieldErrors({});
				setPinTouched(false);
				setForm((current) => ({ ...current, pin: "" }));
			} catch (error) {
				const details = getSdkFieldErrors(error);
				setFieldErrors({ name: details.name, pin: details.pin });
			}
		});
	};
	const remove = () => onDelete(profile.id);

	return (
		<section className="border-border bg-card flex flex-col gap-5 rounded-lg border p-4 sm:p-6">
			<ProfileCardHeader
				profile={profile}
				disabled={disabled}
				onDelete={remove}
				deleteOpen={deleteOpen}
				onDeleteOpenChange={setDeleteOpen}
				previewQuery={previewQuery}
				onTogglePreferences={() => setPreferencesOpen((open) => !open)}
			/>
			<ProfileCardFields
				profileId={profile.id}
				name={name}
				pin={pin}
				policyId={policyId}
				fieldErrors={fieldErrors}
				pinError={pinError}
				disabled={disabled || isSaving}
				onNameChange={(nextName) => {
					setForm((current) => ({ ...current, name: nextName }));
					setFieldErrors((current) => ({ ...current, name: undefined }));
				}}
				onPinChange={(nextPin) => {
					setForm((current) => ({ ...current, pin: nextPin }));
					setFieldErrors((current) => ({ ...current, pin: undefined }));
				}}
				onPinBlur={() => setPinTouched(true)}
				onPolicyChange={(nextPolicyId) => setForm((current) => ({ ...current, policyId: nextPolicyId }))}
			/>
			<AsyncButton
				isPending={isSaving}
				disabled={disabled || pinInvalid || !hasProfileChanges(profile, trimmedName, pin, policyId)}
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
