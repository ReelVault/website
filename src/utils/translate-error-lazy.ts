import type { MessageParams, translateCode as translateCodeFn, translateError as translateErrorFn } from "./translate-error";

interface TranslationModule {
	translateCode: typeof translateCodeFn;
	translateError: typeof translateErrorFn;
}

let modulePromise: Promise<TranslationModule | null> | undefined;

/**
 * Loads the ~20 KB error-message catalog on first use. A failed chunk load must
 * not replace the original error: callers get their fallback text and the next
 * error retries the import instead of caching a rejected promise.
 */
function loadTranslationModule(): Promise<TranslationModule | null> {
	modulePromise ??= loadModuleAttempt();

	return modulePromise;
}

async function loadModuleAttempt(): Promise<TranslationModule | null> {
	try {
		return await import("./translate-error");
	} catch {
		// Do not cache a failed chunk — the next error retries the import.
		modulePromise = undefined;

		return null;
	}
}

export async function lazyTranslateError(error: unknown, fallback: string): Promise<string> {
	const mod = await loadTranslationModule();

	return mod ? mod.translateError(error, fallback) : fallback;
}

export async function lazyTranslateCode(code: string | null | undefined, fallback: string, params?: MessageParams): Promise<string> {
	const mod = await loadTranslationModule();

	return mod ? mod.translateCode(code, fallback, params) : fallback;
}

/**
 * For callers that may unmount or be superseded while the catalog loads. The
 * guard is re-checked after the import; `null` means the result is stale and
 * must not be applied to React state or shown in a toast.
 */
export async function lazyTranslateErrorIfCurrent(error: unknown, fallback: string, isCurrent: () => boolean): Promise<string | null> {
	const mod = await loadTranslationModule();
	if (!isCurrent()) return null;

	return mod ? mod.translateError(error, fallback) : fallback;
}
