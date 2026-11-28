import { Baby } from "lucide-react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";

/** The kids flag is a profile property, so every create/edit form uses the same control. */
export function ProfileKidsToggle({ id, checked, onChange }: { id: string; checked: boolean; onChange: (checked: boolean) => void }) {
	return (
		<Field className="max-w-xl gap-3">
			<div className="flex items-center justify-between gap-4">
				<FieldLabel htmlFor={id} className="flex items-center gap-2">
					<Baby className="size-4" aria-hidden="true" />
					{m.profile_kids_toggle_label()}
				</FieldLabel>
				<Switch id={id} checked={checked} onCheckedChange={onChange} />
			</div>
			<FieldDescription>{m.profile_kids_toggle_description()}</FieldDescription>
		</Field>
	);
}
