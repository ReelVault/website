import { PROFILE_PIN_MAX_LENGTH } from "@reelvault/sdk/common/profile.constants";
import { Lock, User } from "lucide-react";

import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

interface ProfileFormInputsProps {
	name: string;
	pin: string;
	errors?: { name?: string; pin?: string };
	onNameChange: (name: string) => void;
	onPinChange: (pin: string) => void;
}

export function ProfileFormInputs({ name, pin, errors, onNameChange, onPinChange }: ProfileFormInputsProps) {
	return (
		<FieldGroup className="w-full">
			<Field data-invalid={errors?.name ? true : undefined}>
				<Label htmlFor="profile-name">{m.auth_profile_name_label()}</Label>
				<InputGroup>
					<InputGroupAddon>
						<User className="size-4" aria-hidden="true" />
					</InputGroupAddon>
					<InputGroupInput
						id="profile-name"
						name="profile-name"
						autoComplete="nickname"
						placeholder={m.auth_profile_name_placeholder()}
						value={name}
						aria-invalid={errors?.name ? true : undefined}
						aria-describedby={errors?.name ? "profile-name-error" : undefined}
						onChange={(event) => onNameChange(event.target.value)}
					/>
				</InputGroup>
				{errors?.name && <FieldError id="profile-name-error">{errors.name}</FieldError>}
			</Field>
			<Field data-invalid={errors?.pin ? true : undefined}>
				<Label htmlFor="profile-pin">{m.auth_profile_pin_optional()}</Label>
				<InputGroup>
					<InputGroupAddon>
						<Lock className="size-4" aria-hidden="true" />
					</InputGroupAddon>
					<InputGroupInput
						id="profile-pin"
						name="profile-pin"
						autoComplete="new-password"
						type="password"
						placeholder={m.auth_profile_pin_hint()}
						maxLength={PROFILE_PIN_MAX_LENGTH}
						value={pin}
						aria-invalid={errors?.pin ? true : undefined}
						aria-describedby={errors?.pin ? "profile-pin-error" : undefined}
						onChange={(event) => onPinChange(event.target.value.replace(/\D/g, ""))}
					/>
				</InputGroup>
				{errors?.pin && <FieldError id="profile-pin-error">{errors.pin}</FieldError>}
			</Field>
		</FieldGroup>
	);
}
