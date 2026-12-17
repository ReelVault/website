import { FieldError } from "@/components/ui/field";

/** Renders a field error only when the field has one. */
export function FormFieldError({ error, id }: { error?: string; id: string }) {
	return error ? <FieldError id={id}>{error}</FieldError> : null;
}
