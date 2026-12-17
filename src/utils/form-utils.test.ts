import { describe, expect, test } from "bun:test";
import { isValidProfilePin, isValidProfileUnlockPin, PROFILE_PIN_MAX_LENGTH } from "@/utils/form-utils";

/** Setting a PIN uses the server's digit rule; unlocking accepts legacy letter PINs. */
describe("profile PIN rules", () => {
	test("setting a PIN requires 4–8 digits", () => {
		expect(isValidProfilePin("1234")).toBe(true);
		expect(isValidProfilePin("12345678")).toBe(true);
		expect(isValidProfilePin("123")).toBe(false);
		expect(isValidProfilePin("123456789")).toBe(false);
		expect(isValidProfilePin("ab12")).toBe(false);
	});

	test("unlocking accepts legacy letter PINs of 4–8 characters", () => {
		expect(isValidProfileUnlockPin("1234")).toBe(true);
		expect(isValidProfileUnlockPin("ab12")).toBe(true);
		expect(isValidProfileUnlockPin("abcd")).toBe(true);
		expect(isValidProfileUnlockPin("abc")).toBe(false);
		expect(isValidProfileUnlockPin("a".repeat(PROFILE_PIN_MAX_LENGTH + 1))).toBe(false);
	});
});
