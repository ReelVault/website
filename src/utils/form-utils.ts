import { QUICK_CONNECT_CODE_LENGTH } from "@reelvault/sdk/common";

/** FormData.get returns `string | File | null`; only plain string fields are
 * meaningful here, so anything else is treated as missing. */
export function getFormValue(data: FormData, key: string): string {
	const value = data.get(key);

	return typeof value === "string" ? value : "";
}

/** Input length of a formatted Quick Connect code: the server's eight characters plus the dash. Format and check codes with the SDK. */
export const QUICK_CONNECT_INPUT_MAX_LENGTH = QUICK_CONNECT_CODE_LENGTH + 1;

/** A profile PIN is 4–8 digits (the server's rule); every PIN field checks against it. */
export const PROFILE_PIN_MAX_LENGTH = 8;
const PROFILE_PIN_PATTERN = /^\d{4,8}$/;

/** Setting or changing a PIN follows the server's `ProfilePinSchema` (4–8 digits). */
export function isValidProfilePin(pin: string): boolean {
	return PROFILE_PIN_PATTERN.test(pin);
}

/**
 * Unlocking a profile only compares the entered PIN with the stored hash, so it
 * follows `SwitchProfileSchema`: 4–8 characters, including legacy letter PINs
 * created before the digit-only rule.
 */
export function isValidProfileUnlockPin(pin: string): boolean {
	return pin.length >= 4 && pin.length <= PROFILE_PIN_MAX_LENGTH;
}

/** Spread onto an input to mark it invalid and point assistive tech at its error message. */
export function fieldErrorProps(error: string | undefined, errorId: string) {
	return error ? { "aria-invalid": true, "aria-describedby": errorId } : {};
}
