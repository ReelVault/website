import type { NativeValidationHint } from "@/hooks/use-native-validation-hint";
import { m } from "@/paraglide/messages";

function hintText(hint: NativeValidationHint): string {
	if (hint === "email-format") return m.form_validation_email();
	if (hint === "too-short") return m.form_validation_too_short();
	if (hint === "range") return m.form_validation_range();
	if (hint === "invalid") return m.form_validation_invalid();

	return m.form_validation_required();
}

/** Localized replacement for the browser's native validation bubble. */
export function FormValidationHint({ hint }: { hint: NativeValidationHint | undefined }) {
	if (hint === undefined) return null;

	return (
		<p role="alert" className="text-destructive text-sm">
			{hintText(hint)}
		</p>
	);
}
