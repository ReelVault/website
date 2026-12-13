import type { AdminCreateUserProfile, CreateProfile } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { AsyncButton } from "@/components/async-button";
import { ProfilePolicySelect } from "@/components/profile-policy-select";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface CreateProfileFormValues {
	name: string;
	pin: string;
	policyId: string | null;
}

const EMPTY_VALUES: CreateProfileFormValues = { name: "", pin: "", policyId: null };

/** Profile name, optional PIN and policy are sent in the same create request. */
export function CreateProfileForm({
	onCreate,
	onCancel,
	isCreating,
}: {
	onCreate: (body: AdminCreateUserProfile) => Promise<unknown>;
	onCancel: () => void;
	isCreating: boolean;
}) {
	// The required-name error appears only after the field was blurred or a
	// save was attempted — never on the pristine form.
	const [showValidation, setShowValidation] = useState(false);
	const form = useForm({
		defaultValues: { ...EMPTY_VALUES },
		onSubmit: async ({ value }) => {
			if (!value.name.trim()) return;

			const body: CreateProfile = {
				name: value.name.trim(),
				...(value.pin ? { pin: value.pin } : {}),
				...(value.policyId ? { policyId: value.policyId } : {}),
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
				setShowValidation(true);
				detach(form.handleSubmit());
			}}
		>
			<AdminFormSection title={m.admin_users_profile_form_title()}>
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
								onBlur={() => setShowValidation(true)}
								onChange={(event) => field.handleChange(event.target.value)}
								aria-invalid={showValidation && !field.state.value.trim()}
								aria-describedby={showValidation && !field.state.value.trim() ? "create-profile-name-error" : undefined}
							/>
							{showValidation && !field.state.value.trim() && (
								<FieldError id="create-profile-name-error">{m.admin_users_form_name_required()}</FieldError>
							)}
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
				<form.Field name="policyId">
					{(field) => (
						<ProfilePolicySelect
							id="admin-create-profile-policy"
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
				<form.Subscribe selector={(state) => !state.values.name.trim()}>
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
