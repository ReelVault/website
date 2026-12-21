import { NetworkError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "@reelvault/sdk/client";

import { m } from "@/paraglide/messages";
import { translateByKey, translateError } from "@/utils/translate-error";

/**
 * Status-based fallback for `ReelVaultError`s the server did not tag with a
 * translatable `code` (e.g. better-auth's 401 on login). Without this the UI
 * showed the SDK's technical message — "HTTP 401: … (POST http://…/v1/…)".
 */
function messageForStatus(status: number): string {
	if (status === 401) return m.unauthorized();

	if (status === 403) return m.forbidden();

	if (status === 404) return m.not_found();

	if (status === 408) return m.timeout();

	if (status === 409) return m.conflict();

	if (status === 429) return m.too_many_requests();

	if (status >= 500) return m.internal();

	return m.validation();
}

type SdkFieldErrors = Record<string, string>;

interface ValidationDetail {
	path: string;
	message: string;
}

function readValidationDetails(data: unknown): ValidationDetail[] {
	if (typeof data !== "object" || data === null) return [];

	const details: unknown = Reflect.get(data, "details");
	if (!Array.isArray(details)) return [];

	const result: ValidationDetail[] = [];
	for (const entry of details) {
		if (typeof entry !== "object" || entry === null) continue;

		const path: unknown = Reflect.get(entry, "path");
		const message: unknown = Reflect.get(entry, "message");
		if (typeof path === "string" && typeof message === "string" && message.trim() !== "") {
			result.push({ path, message });
		}
	}

	return result;
}

const ARRAY_INDEX_SEGMENT = /^\d+$/;

/** Maps a server field path (`/email`, `/profile/pin`) to the form field name (`email`, `pin`). */
function fieldNameFromPath(path: string): string {
	const segments = path.split("/").filter((segment) => segment !== "" && !ARRAY_INDEX_SEGMENT.test(segment));

	return segments.at(-1) ?? "";
}

function setFieldError(fields: SdkFieldErrors, path: string, message: string): void {
	const name = fieldNameFromPath(path);
	if (!name || message.trim() === "" || name in fields) return;

	fields[name] = message;
}

/**
 * Server and SDK validation failures carry per-field messages. This maps them
 * to the form field names so they can be shown next to the offending control
 * instead of collapsing into one generic "invalid data" banner.
 */
export function getSdkFieldErrors(error: unknown): SdkFieldErrors {
	const fields: SdkFieldErrors = {};

	if (error instanceof ReelVaultValidationError) {
		for (const field of error.errors) setFieldError(fields, field.path, field.message);

		return fields;
	}

	if (error instanceof ReelVaultError) {
		for (const detail of readValidationDetails(error.data)) setFieldError(fields, detail.path, detail.message);
	}

	return fields;
}

/**
 * Resolves a user-facing message from an SDK error. The server sends a stable
 * `code` + `params` (no text), so the translation catalog owns the wording.
 * Errors without a code fall back to a status-based message. The SDK's own
 * network and timeout errors, and any other thrown value, get a translated
 * message too: their English text, and the request address in it, is never shown.
 *
 * Lives apart from `client.ts` on purpose: it pulls the full code→message
 * catalog, which must stay out of the eager startup graph.
 */
export function getSdkErrorMessage(error: unknown): string | undefined {
	if (error instanceof ReelVaultValidationError) {
		const messages: string[] = [];
		for (const field of error.errors) {
			if (field.message) messages.push(field.message);
		}

		return messages.length > 0 ? messages.join(" ") : m.validation();
	}

	if (error instanceof ReelVaultError) {
		if (error.code) {
			const translated = translateByKey(error.code, error.params ?? undefined);
			if (translated !== error.code) return translated;
		}

		return messageForStatus(error.status);
	}

	if (error instanceof NetworkError) return m.auth_server_unreachable_desc();

	if (error instanceof TimeoutError) return m.request_timeout();

	if (error) return translateError(error, m.user_unknown_error());

	return undefined;
}
