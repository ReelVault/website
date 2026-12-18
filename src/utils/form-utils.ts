import { QUICK_CONNECT_CODE_LENGTH } from "@reelvault/sdk/common";

/** FormData.get returns `string | File | null`; only plain string fields are
 * meaningful here, so anything else is treated as missing. */
export function getFormValue(data: FormData, key: string): string {
	const value = data.get(key);

	return typeof value === "string" ? value : "";
}

/** Input length of a formatted Quick Connect code: the server's eight characters plus the dash. Format and check codes with the SDK. */
export const QUICK_CONNECT_INPUT_MAX_LENGTH = QUICK_CONNECT_CODE_LENGTH + 1;

/** Spread onto an input to mark it invalid and point assistive tech at its error message. */
export function fieldErrorProps(error: string | undefined, errorId: string) {
	return error ? { "aria-invalid": true, "aria-describedby": errorId } : {};
}

/** Mirrors the server's `email` format constraint (`sdk/common/schema-t.ts`). */
const EMAIL_ADDRESS_PATTERN =
	/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

/** True when the trimmed address matches the server's e-mail format contract. */
export function isValidEmailAddress(value: string): boolean {
	return EMAIL_ADDRESS_PATTERN.test(value.trim());
}
