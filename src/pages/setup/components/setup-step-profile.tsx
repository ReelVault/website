import { User } from "lucide-react";

import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

/** First-run profile step: names the administrator's own profile. */
export function SetupStepProfile({ name, error, onNameChange }: { name: string; error?: string; onNameChange: (name: string) => void }) {
	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-1">
				<h2 data-setup-step-heading tabIndex={-1} className="text-lg font-semibold tracking-tight">
					{m.setup_profile_title()}
				</h2>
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
			</FieldGroup>
		</div>
	);
}
