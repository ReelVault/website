import { type SyntheticEvent, useState } from "react";

/** Category of the native constraint violation the browser would otherwise bubble in its own language. */
export type NativeValidationHint = "required" | "email-format" | "too-short" | "range" | "invalid";

/**
 * Intercepts native HTML constraint validation so a form shows one localized
 * hint instead of the browser's own bubble. Attach `formProps` to the `<form>`
 * and render `<FormValidationHint hint={hint} />`.
 */
export function useNativeValidationHint() {
	const [hint, setHint] = useState<NativeValidationHint | undefined>();

	const onInvalid = (event: SyntheticEvent<HTMLFormElement>) => {
		event.preventDefault();
		const target = event.target;
		if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;

		const { validity } = target;
		if (validity.typeMismatch) setHint("email-format");
		else if (validity.tooShort) setHint("too-short");
		else if (validity.rangeUnderflow || validity.rangeOverflow) setHint("range");
		else if (validity.valueMissing) setHint("required");
		else setHint("invalid");
	};

	const onInput = () => {
		if (hint !== undefined) setHint(undefined);
	};

	return { hint, formProps: { onInvalid, onInput } };
}
