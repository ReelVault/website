import { afterEach, describe, expect, test } from "bun:test";

import { NetworkError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "@reelvault/sdk/client";

import { getSdkErrorMessage, getSdkFieldErrors } from "@/client/sdk-error-message";
import { overwriteGetLocale } from "@/paraglide/runtime";

/**
 * An SDK failure that carries no server code reaches the screen as a translated sentence. The SDK's own English text,
 * and the request address in it, is never shown.
 */

const CHECK_URL = "https://media.example.com/v1/auth/quick-connect/check";
const NETWORK_FAILURE = new NetworkError("Network request failed", CHECK_URL, new Error("offline"), "POST");
const TIMEOUT = new TimeoutError(CHECK_URL, 30_000);

afterEach(() => {
	overwriteGetLocale(() => "en");
});

describe("SDK failures on the screen", () => {
	test("a network failure says the server could not be reached, in English", () => {
		overwriteGetLocale(() => "en");

		expect(getSdkErrorMessage(NETWORK_FAILURE)).toBe("Could not reach the server. Check your connection and try again.");
	});

	test("a network failure says the same in Polish, never the SDK's English text", () => {
		overwriteGetLocale(() => "pl");

		expect(getSdkErrorMessage(NETWORK_FAILURE)).toBe("Nie udało się połączyć z serwerem. Sprawdź połączenie i spróbuj ponownie.");
	});

	test("a timeout says the server did not answer, in Polish", () => {
		overwriteGetLocale(() => "pl");

		expect(getSdkErrorMessage(TIMEOUT)).toBe("Przekroczono czas oczekiwania na odpowiedź serwera.");
	});

	test("any other thrown value gets the translated unknown-error text, never its own message", () => {
		overwriteGetLocale(() => "pl");

		expect(getSdkErrorMessage(new Error("Network request failed"))).toBe("Nieznany błąd");
		expect(getSdkErrorMessage("boom")).toBe("Nieznany błąd");
	});

	test("a validation failure with no field message says the data is invalid, in Polish", () => {
		overwriteGetLocale(() => "pl");

		expect(getSdkErrorMessage(new ReelVaultValidationError([], {}))).toBe("Nieprawidłowe dane.");
	});

	test("nothing to show is undefined, so the caller's fallback is used", () => {
		expect(getSdkErrorMessage(undefined)).toBeUndefined();
	});
});

describe("server field validation errors", () => {
	test("maps server validation details to field names", () => {
		const error = new ReelVaultError(
			400,
			"Bad Request",
			{
				code: "validation.invalid_request",
				details: [
					{ path: "/email", message: "Expected string to match 'email' format" },
					{ path: "/profile/pin", message: "Expected string length greater or equal to 4" },
				],
			},
			"/v1/setup",
		);

		expect(getSdkFieldErrors(error)).toEqual({
			email: "Expected string to match 'email' format",
			pin: "Expected string length greater or equal to 4",
		});
	});

	test("keeps the first message per field and ignores malformed entries", () => {
		const error = new ReelVaultError(
			400,
			"Bad Request",
			{
				details: [
					{ path: "/name", message: "First" },
					{ path: "/name", message: "Second" },
					{ path: "/bad", message: "" },
					"not a detail",
					{ path: "/items/0/label", message: "Label too long" },
				],
			},
			"/v1/x",
		);

		expect(getSdkFieldErrors(error)).toEqual({ name: "First", label: "Label too long" });
	});

	test("reads local SDK validation errors too", () => {
		const error = new ReelVaultValidationError([{ path: "email", message: "Bad email", value: "x" }], {});

		expect(getSdkFieldErrors(error)).toEqual({ email: "Bad email" });
	});

	test("returns no fields for errors without details", () => {
		expect(getSdkFieldErrors(new Error("boom"))).toEqual({});
		expect(getSdkFieldErrors(undefined)).toEqual({});
	});
});
