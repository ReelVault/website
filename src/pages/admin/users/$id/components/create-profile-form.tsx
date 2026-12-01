import type { AdminCreateUserProfile, CreateProfile } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { UserPlus } from "lucide-react";
import { AsyncButton } from "@/components/async-button";
import { ProfileKidsToggle } from "@/components/profile-kids-toggle";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import {
	buildCreatePolicy,
	INHERITED_POLICY,
	isInvalidPolicy,
	type ProfilePolicyValues,
} from "@/pages/auth/profiles/components/profile-policy.utils";
import { ProfilePolicyFields } from "@/pages/auth/profiles/components/profile-policy-fields";
import { m } from "@/paraglide/messages";

interface CreateProfileFormValues {
	name: string;
	pin: string;
	kids: boolean;
	policy: ProfilePolicyValues;
}

const EMPTY_VALUES: CreateProfileFormValues = { name: "", pin: "", kids: false, policy: INHERITED_POLICY };

/** Profile name, optional PIN and kids flag are sent in the same create request. */
export function CreateProfileForm({
	onCreate,
	onCancel,
	isCreating,
}: {
	onCreate: (body: AdminCreateUserProfile) => Promise<unknown>;
	onCancel: () => void;
	isCreating: boolean;
}) {
	const form = useForm({
		defaultValues: { ...EMPTY_VALUES },
		onSubmit: async ({ value }) => {
			if (!value.name.trim() || isInvalidPolicy(value.policy)) return;

			const body: CreateProfile = {
				name: value.name.trim(),
				...(value.pin ? { pin: value.pin } : {}),
				kids: value.kids,
				...buildCreatePolicy(value.policy),
			};
			await onCreate(body);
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
			<AdminFormSection title={m.admin_users_profile_form_title()} description={m.admin_users_profile_form_desc()}>
				<form.Field name="name">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="create-profile-name">{m.admin_users_profile_name_label()}</Label>
							<Input
								id="create-profile-name"
								name="profile-name"
								autoComplete="nickname"
								required
								maxLength={100}
								value={field.state.value}
								onChange={(event) => field.handleChange(event.target.value)}
							/>
							{!field.state.value.trim() && <FieldError>{m.admin_users_form_name_required()}</FieldError>}
						</div>
					)}
				</form.Field>
				<form.Field name="pin">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<FieldLabel htmlFor="create-profile-pin">{m.admin_users_pin_optional_label()}</FieldLabel>
							<Input
								id="create-profile-pin"
								name="profile-pin"
								type="password"
								inputMode="numeric"
								autoComplete="new-password"
								minLength={4}
								maxLength={32}
								placeholder={m.admin_users_pin_optional_hint()}
								value={field.state.value}
								onChange={(event) => field.handleChange(event.target.value)}
							/>
						</div>
					)}
				</form.Field>
				<form.Field name="kids">
					{(field) => <ProfileKidsToggle id="create-profile-kids" checked={field.state.value} onChange={field.handleChange} />}
				</form.Field>
				<form.Field name="policy">
					{(field) => (
						<ProfilePolicyFields
							idPrefix="admin-create-profile"
							value={field.state.value}
							onChange={field.handleChange}
							disabled={isCreating}
						/>
					)}
				</form.Field>
			</AdminFormSection>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<form.Subscribe selector={(state) => !state.values.name.trim() || isInvalidPolicy(state.values.policy)}>
					{(invalid) => (
						<AsyncButton
							type="submit"
							isPending={isCreating}
							pendingLabel={m.admin_users_creating_profile()}
							disabled={invalid}
							className="gap-2"
						>
							<UserPlus className="size-4" />
							{m.admin_users_create_profile()}
						</AsyncButton>
					)}
				</form.Subscribe>
			</AdminStickyActions>
		</form>
	);
}
