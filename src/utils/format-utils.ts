import { m } from "@/paraglide/messages";
import { getAppLocale } from "@/utils/locale";

const numberFormatters = new Map<string, Intl.NumberFormat>();
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const relativeTimeFormatters = new Map<string, Intl.RelativeTimeFormat>();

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
	const key = `${locale}:${JSON.stringify(options ?? {})}`;
	let formatter = numberFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.NumberFormat(getLocaleTag(locale), options);
		numberFormatters.set(key, formatter);
	}

	return formatter;
}

export function getDateTimeFormatter(options?: Intl.DateTimeFormatOptions, locale: string = getAppLocale()): Intl.DateTimeFormat {
	const key = `${locale}:${JSON.stringify(options ?? {})}`;
	let formatter = dateTimeFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(getLocaleTag(locale), options);
		dateTimeFormatters.set(key, formatter);
	}

	return formatter;
}

export function getRelativeTimeFormatter(
	options?: Intl.RelativeTimeFormatOptions,
	locale: string = getAppLocale(),
): Intl.RelativeTimeFormat {
	const key = `${locale}:${JSON.stringify(options ?? {})}`;
	let formatter = relativeTimeFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.RelativeTimeFormat(locale, options);
		relativeTimeFormatters.set(key, formatter);
	}

	return formatter;
}

function isInvalidDate(value: Date | number): boolean {
	return typeof value === "number" ? !Number.isFinite(value) : Number.isNaN(value.getTime());
}

export const shortTimeFormatter = {
	format(date?: Date | number): string {
		if (date !== undefined && isInvalidDate(date)) return "—";

		return getDateTimeFormatter({ timeStyle: "medium" }).format(date);
	},
	formatToParts(date?: Date | number): Intl.DateTimeFormatPart[] {
		if (date !== undefined && isInvalidDate(date)) return [{ type: "literal", value: "—" }];

		return getDateTimeFormatter({ timeStyle: "medium" }).formatToParts(date);
	},
};

export const shortDateFormatter = {
	format(date?: Date | number): string {
		if (date !== undefined && isInvalidDate(date)) return "—";

		return getDateTimeFormatter({ dateStyle: "medium" }).format(date);
	},
	formatToParts(date?: Date | number): Intl.DateTimeFormatPart[] {
		if (date !== undefined && isInvalidDate(date)) return [{ type: "literal", value: "—" }];

		return getDateTimeFormatter({ dateStyle: "medium" }).formatToParts(date);
	},
};

export function formatNumber(value: number | null | undefined, options?: Intl.NumberFormatOptions): string {
	return value == null ? "—" : getNumberFormatter(options).format(value);
}

export function formatRating(value: number | null | undefined): string {
	return value == null ? "—" : getNumberFormatter({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

/** Intl formatters throw RangeError on an invalid Date; API/plugin data may contain one. */
function toValidDate(value: Date | string | number): Date | null {
	const date = value instanceof Date ? value : new Date(value);

	return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter({ dateStyle: "medium" }).format(date) : "—";
}

export function formatDateTime(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter({ dateStyle: "medium", timeStyle: "short" }).format(date) : "—";
}

export function formatFullDateTime(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter({ dateStyle: "medium", timeStyle: "medium" }).format(date) : "—";
}

export function formatWeekday(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);

	return date ? getDateTimeFormatter({ weekday: "short" }).format(date) : "—";
}

export function formatTimeAgo(value: Date | string | number | null | undefined): string {
	if (value == null) return "—";

	const date = toValidDate(value);
	if (!date) return "—";

	const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
	if (diffSeconds < 60) return m.common_just_new();

	const diffMinutes = Math.floor(diffSeconds / 60);
	if (diffMinutes < 60) {
		return getRelativeTimeFormatter({ numeric: "auto", style: "short" }).format(-diffMinutes, "minute");
	}

	const diffHours = Math.floor(diffMinutes / 60);
	if (diffHours < 24) {
		return getRelativeTimeFormatter({ numeric: "auto", style: "short" }).format(-diffHours, "hour");
	}

	const diffDays = Math.floor(diffHours / 24);
	if (diffDays === 1) {
		const str = getRelativeTimeFormatter({ numeric: "auto", style: "short" }).format(-1, "day");

		return str.charAt(0).toUpperCase() + str.slice(1);
	}

	if (diffDays < 30) {
		return getRelativeTimeFormatter({ numeric: "auto", style: "short" }).format(-diffDays, "day");
	}

	return formatDate(value);
}

export function formatBitrate(bitRate: number | null | undefined): string | null {
	if (!bitRate) return null;

	const mbps = (bitRate / 1000 / 1000).toFixed(1);

	return `${mbps} Mbps`;
}

export function formatAudioChannels(channels: number | null | undefined, layout: string | null | undefined): string {
	if (layout) return layout;

	if (!channels) return "Stereo";

	if (channels === 1) return "Mono";

	if (channels === 2) return "Stereo (2.0)";

	if (channels === 6) return "5.1 Surround";

	if (channels === 8) return "7.1 Surround";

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
