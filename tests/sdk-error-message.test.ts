import { afterEach, describe, expect, test } from "bun:test";
import { NetworkError, ReelVaultValidationError, TimeoutError } from "@reelvault/sdk/client";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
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

		expect(getSdkErrorMessage(NETWORK_FAILURE)).toBe("We could not reach the server. Check your connection and try again.");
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
