import { describe, expect, test } from "bun:test";

import { type SetupForm, validateStep } from "@/pages/setup/setup-helpers";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

const ACCOUNT_FORM: SetupForm = {
	setupToken: "",
	name: "Admin",
	email: "admin@example.com",
	password: "",
	confirmPassword: "",
};

describe("setup account validation", () => {
	test("requires the shared minimum password length of 8 characters", () => {
		const short = validateStep("account", { ...ACCOUNT_FORM, password: "1234567", confirmPassword: "1234567" }, "", false, []);
		expect(short.password).toBe(m.setup_password_min_length());

		const valid = validateStep("account", { ...ACCOUNT_FORM, password: "12345678", confirmPassword: "12345678" }, "", false, []);
		expect(valid.password).toBeUndefined();
	});

	test("still requires the confirmation to match", () => {
		const mismatch = validateStep("account", { ...ACCOUNT_FORM, password: "12345678", confirmPassword: "12345679" }, "", false, []);
		expect(mismatch.confirmPassword).toBe(m.setup_passwords_must_match());
	});

	test("rejects a malformed email before the server sees it", () => {
		const malformed = validateStep(
			"account",
			{ ...ACCOUNT_FORM, email: "not-an-email", password: "12345678", confirmPassword: "12345678" },
			"",
			false,
			[],
		);
		expect(malformed.email).toBe(m.form_validation_email());

		const spaced = validateStep(
			"account",
			{ ...ACCOUNT_FORM, email: "  admin@example.com  ", password: "12345678", confirmPassword: "12345678" },
			"",
			false,
			[],
		);
		expect(spaced.email).toBeUndefined();
	});
});
