import { User } from "lucide-react";
import { ProfileKidsToggle } from "@/components/profile-kids-toggle";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

/** First-run profile step: reuses the profile form controls and the server-owned kids flag. */
export function SetupStepProfile({
	name,
	kids,
	error,
	onNameChange,
	onKidsChange,
}: {
	name: string;
	kids: boolean;
	error?: string;
	onNameChange: (name: string) => void;
	onKidsChange: (kids: boolean) => void;
}) {
	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-1">
				<h2 className="text-lg font-semibold tracking-tight">{m.setup_profile_title()}</h2>
				<p className="text-muted-foreground text-sm">{m.setup_profile_desc()}</p>
			</div>
			<FieldGroup>
				<Field data-invalid={error ? true : undefined}>
					<Label htmlFor="setup-profile-name">{m.setup_profile_name_label()}</Label>
					<InputGroup>
						<InputGroupAddon>
							<User className="size-4" aria-hidden="true" />
						</InputGroupAddon>
						<InputGroupInput
							id="setup-profile-name"
							value={name}
							onChange={(event) => onNameChange(event.target.value)}
							placeholder={m.setup_profile_name_placeholder()}
							autoComplete="nickname"
							aria-invalid={error ? true : undefined}
						/>
					</InputGroup>
					{error && <FieldError>{error}</FieldError>}
				</Field>
				<ProfileKidsToggle id="setup-profile-kids" checked={kids} onChange={onKidsChange} />
			</FieldGroup>
		</div>
	);
}
