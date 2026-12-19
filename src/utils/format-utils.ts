import { m } from "@/paraglide/messages";
import { getAppLocale } from "@/utils/locale";

const numberFormatters = new Map<string, Intl.NumberFormat>();
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const relativeTimeFormatters = new Map<string, Intl.RelativeTimeFormat>();

// Identity-keyed fast path for interned option objects (the fixed shapes
// below and hoisted caller consts): skips building the JSON cache key.
// Locale is still resolved per call; unregistered literals take the
// JSON-keyed caches exactly as before, with no identity-cache writes.
const internedOptions = new WeakSet<object>();
const numberIdentityFormatters = new WeakMap<object, Map<string, Intl.NumberFormat>>();
const dateTimeIdentityFormatters = new WeakMap<object, Map<string, Intl.DateTimeFormat>>();
const relativeTimeIdentityFormatters = new WeakMap<object, Map<string, Intl.RelativeTimeFormat>>();

/** Registers a stable, never-mutated options object for identity-keyed formatter caching. */
export function internFormatterOptions<T extends object>(options: T): T {
	internedOptions.add(options);

	return options;
}

function identityHit<T>(cache: WeakMap<object, Map<string, T>>, options: object, locale: string): T | undefined {
	return cache.get(options)?.get(locale);
}

function identityStore<T>(cache: WeakMap<object, Map<string, T>>, options: object, locale: string, formatter: T): void {
	const byLocale = cache.get(options);
	if (byLocale) {
		byLocale.set(locale, formatter);
	} else {
		cache.set(options, new Map([[locale, formatter]]));
	}
}

const LOCALE_TAGS: Readonly<Partial<Record<string, string>>> = {
	pl: "pl-PL",
	es: "es-ES",
	de: "de-DE",
	fr: "fr-FR",
	pt: "pt-BR",
	it: "it-IT",
};

export function getLocaleTag(locale: string = getAppLocale()): string {
	return LOCALE_TAGS[locale] ?? "en-US";
}

export function getNumberFormatter(options?: Intl.NumberFormatOptions, locale: string = getAppLocale()): Intl.NumberFormat {
	const interned = options !== undefined && internedOptions.has(options);
	if (interned) {
		const hit = identityHit(numberIdentityFormatters, options, locale);
		if (hit) return hit;
	}

	const key = `${locale}:${JSON.stringify(options ?? {})}`;
	let formatter = numberFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.NumberFormat(getLocaleTag(locale), options);
		numberFormatters.set(key, formatter);
	}

	if (interned) identityStore(numberIdentityFormatters, options, locale, formatter);

	return formatter;
}

export function getDateTimeFormatter(options?: Intl.DateTimeFormatOptions, locale: string = getAppLocale()): Intl.DateTimeFormat {
	const interned = options !== undefined && internedOptions.has(options);
	if (interned) {
		const hit = identityHit(dateTimeIdentityFormatters, options, locale);
		if (hit) return hit;
	}

	const key = `${locale}:${JSON.stringify(options ?? {})}`;
	let formatter = dateTimeFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(getLocaleTag(locale), options);
		dateTimeFormatters.set(key, formatter);
	}

	if (interned) identityStore(dateTimeIdentityFormatters, options, locale, formatter);

	return formatter;
}

export function getRelativeTimeFormatter(
	options?: Intl.RelativeTimeFormatOptions,
	locale: string = getAppLocale(),
): Intl.RelativeTimeFormat {
	const interned = options !== undefined && internedOptions.has(options);
	if (interned) {
		const hit = identityHit(relativeTimeIdentityFormatters, options, locale);
		if (hit) return hit;
	}

	const key = `${locale}:${JSON.stringify(options ?? {})}`;
	let formatter = relativeTimeFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.RelativeTimeFormat(getLocaleTag(locale), options);
		relativeTimeFormatters.set(key, formatter);
	}

	if (interned) identityStore(relativeTimeIdentityFormatters, options, locale, formatter);

	return formatter;
}

function isInvalidDate(value: Date | number): boolean {
	return typeof value === "number" ? !Number.isFinite(value) : Number.isNaN(value.getTime());
}

const SHORT_TIME_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ timeStyle: "medium" });
const SHORT_DATE_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ dateStyle: "medium" });
const RATING_OPTIONS: Intl.NumberFormatOptions = internFormatterOptions({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
const BITRATE_OPTIONS: Intl.NumberFormatOptions = internFormatterOptions({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
const DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ dateStyle: "medium", timeStyle: "short" });
const FULL_DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ dateStyle: "medium", timeStyle: "medium" });
const WEEKDAY_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ weekday: "short" });
const RELATIVE_TIME_OPTIONS: Intl.RelativeTimeFormatOptions = internFormatterOptions({ numeric: "auto", style: "short" });

export const shortTimeFormatter = {
	format(date?: Date | number): string {
		if (date !== undefined && isInvalidDate(date)) return "—";

		return getDateTimeFormatter(SHORT_TIME_OPTIONS).format(date);
	},
	formatToParts(date?: Date | number): Intl.DateTimeFormatPart[] {
		if (date !== undefined && isInvalidDate(date)) return [{ type: "literal", value: "—" }];

		return getDateTimeFormatter(SHORT_TIME_OPTIONS).formatToParts(date);
	},
};

export const shortDateFormatter = {
	format(date?: Date | number): string {
		if (date !== undefined && isInvalidDate(date)) return "—";

		return getDateTimeFormatter(SHORT_DATE_OPTIONS).format(date);
	},
	formatToParts(date?: Date | number): Intl.DateTimeFormatPart[] {
		if (date !== undefined && isInvalidDate(date)) return [{ type: "literal", value: "—" }];

		return getDateTimeFormatter(SHORT_DATE_OPTIONS).formatToParts(date);
	},
};

export function formatNumber(value: number | null | undefined, options?: Intl.NumberFormatOptions): string {
	return value == null ? "—" : getNumberFormatter(options).format(value);
}

export function formatRating(value: number | null | undefined): string {
	return value == null ? "—" : getNumberFormatter(RATING_OPTIONS).format(value);
}

/** Intl formatters throw RangeError on an invalid Date; API/plugin data may contain one. */
function toValidDate(value: Date | string | number): Date | null {
	const date = value instanceof Date ? value : new Date(value);

	return Number.isNaN(date.getTime()) ? null : date;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_ONLY_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ dateStyle: "medium", timeZone: "UTC" });

/** Parses a `YYYY-MM-DD` calendar day as UTC midnight; null for malformed or impossible days. */
export function parseDateOnly(value: string): Date | null {
	const match = DATE_ONLY_PATTERN.exec(value);
	if (!match) return null;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(Date.UTC(year, month - 1, day));

	return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

export function formatDate(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter(SHORT_DATE_OPTIONS).format(date) : "—";
}

/** Formats a calendar day (`YYYY-MM-DD`) in UTC so a negative offset cannot show the previous day. */
export function formatDateOnly(value: string | null | undefined): string {
	if (value == null) return "—";

	if (DATE_ONLY_PATTERN.test(value)) {
		const dateOnly = parseDateOnly(value);

		return dateOnly ? getDateTimeFormatter(DATE_ONLY_OPTIONS).format(dateOnly) : "—";
	}

	return formatDate(value);
}

export function formatDateTime(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter(DATE_TIME_OPTIONS).format(date) : "—";
}

export function formatFullDateTime(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter(FULL_DATE_TIME_OPTIONS).format(date) : "—";
}

export function formatWeekday(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter(WEEKDAY_OPTIONS).format(date) : "—";
}

export function formatTimeAgo(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);
	if (!date) return "—";

	const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
	if (diffSeconds < 60) return m.common_just_new();

	const diffMinutes = Math.floor(diffSeconds / 60);
	if (diffMinutes < 60) {
		return getRelativeTimeFormatter(RELATIVE_TIME_OPTIONS).format(-diffMinutes, "minute");
	}

	const diffHours = Math.floor(diffMinutes / 60);
	if (diffHours < 24) {
		return getRelativeTimeFormatter(RELATIVE_TIME_OPTIONS).format(-diffHours, "hour");
	}

	const diffDays = Math.floor(diffHours / 24);
	if (diffDays === 1) {
		const str = getRelativeTimeFormatter(RELATIVE_TIME_OPTIONS).format(-1, "day");

		return str.charAt(0).toUpperCase() + str.slice(1);
	}

	if (diffDays < 30) {
		return getRelativeTimeFormatter(RELATIVE_TIME_OPTIONS).format(-diffDays, "day");
	}

	return formatDate(value);
}

export function formatBitrate(bitRate: number | null | undefined): string | null {
	if (!bitRate) return null;

	return `${formatNumber(bitRate / 1000 / 1000, BITRATE_OPTIONS)} Mbps`;
}

export function formatAudioChannels(channels: number | null | undefined, layout: string | null | undefined): string {
	if (layout) return layout;

	if (!channels) return m.common_audio_stereo();

	if (channels === 1) return m.common_audio_mono();

	if (channels === 2) return m.common_audio_stereo_2_0();

	if (channels === 6) return m.common_audio_surround_5_1();

	if (channels === 8) return m.common_audio_surround_7_1();

	return `${channels} ch`;
}

export function formatTimestamp(totalSecs: number): string {
	const mins = Math.floor(totalSecs / 60);
	const secs = Math.floor(totalSecs % 60);
	const hrs = Math.floor(mins / 60);
	const remMins = mins % 60;

	if (hrs > 0) {
		return `${hrs.toString().padStart(2, "0")}:${remMins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
	}

	return `${remMins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function formatCountdown(seconds: number): string {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;

	return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}
