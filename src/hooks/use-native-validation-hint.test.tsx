import { afterEach, describe, expect, test } from "bun:test";

import { FormValidationHint } from "@/components/form-validation-hint";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { useNativeValidationHint } from "./use-native-validation-hint";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

function Harness() {
	const { hint, formProps } = useNativeValidationHint();

	return (
		<form {...formProps}>
			<input aria-label="Email" type="email" required />
			<FormValidationHint hint={hint} />
		</form>
	);
}

describe("useNativeValidationHint", () => {
	test("replaces a browser bubble for an email mismatch with a localized hint, cleared on input", () => {
		const view = render(<Harness />);
		const input = view.getByLabelText("Email") as HTMLInputElement;
		Object.defineProperty(input, "validity", {
			value: { typeMismatch: true, tooShort: false, rangeUnderflow: false, rangeOverflow: false, valueMissing: false },
			configurable: true,
		});

		fireEvent.invalid(input);
		expect(view.getByRole("alert").textContent).toBe("Enter a valid e-mail address.");

		fireEvent.input(input);
		expect(view.queryByRole("alert")).toBeNull();
	});

	test("renders each localized hint kind", () => {
		for (const [hint, text] of [
			["required", "Fill in all required fields."],
			["too-short", "Some fields are too short."],
			["range", "The value is outside the allowed range."],
			["invalid", "Check the highlighted field."],
		] as const) {
			const view = render(<FormValidationHint hint={hint} />);
			expect(view.getByRole("alert").textContent).toBe(text);
			cleanup();
		}
	});
});
