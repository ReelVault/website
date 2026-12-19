import { detach } from "@/lib/detach";
import type { Locale } from "@/paraglide/runtime";
import { getLocale, isLocale, setLocale } from "@/paraglide/runtime";

/**
 * Never throws — paraglide's `getLocale()` throws when no strategy resolves,
 * which cannot happen with our strategy chain but keeps call sites safe.
 */
export function getAppLocale(): Locale {
	try {
		return getLocale();
	} catch {
		return "en";
	}
}

const LANGUAGE_SUBTAG_SEPARATOR = /[-_]/;
const RTL_LANGUAGES = new Set([
	"ar",
	"arc",
	"azb",
	"bqi",
	"ckb",
	"dv",
	"fa",
	"glk",
	"he",
	"khw",
	"ksw",
	"ku",
	"mzn",
	"nqo",
	"pnb",
	"ps",
	"sd",
	"syr",
	"ug",
	"ur",
	"yi",
]);

/** Writing direction of the app locale's language subtag; every shipped catalogue is LTR today. */
export function getAppDirection(locale: string): "ltr" | "rtl" {
	const language = locale.toLowerCase().split(LANGUAGE_SUBTAG_SEPARATOR)[0] ?? "";

	return RTL_LANGUAGES.has(language) ? "rtl" : "ltr";
}

/**
 * Switches the app language. Delegates to paraglide's `setLocale`, which
 * persists via the localStorage strategy and performs a full document
 * reload so every translated string re-renders against the new locale.
 */
export function setAppLocale(locale: Locale): void {
	if (!isLocale(locale) || locale === getAppLocale()) return;

	// setLocale may return void or a promise depending on the runtime entry point.
	detach(Promise.resolve(setLocale(locale)));
}
