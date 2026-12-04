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

export function isValidProfilePin(pin: string): boolean {
	return PROFILE_PIN_PATTERN.test(pin);
}
