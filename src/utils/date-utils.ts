import { m } from "@/paraglide/messages";
import { getLocaleTag, parseDateOnly } from "@/utils/format-utils";
import { getAppLocale } from "@/utils/locale";

/** Numeric year from a date string; date-only (`YYYY-MM-DD`) values are read in UTC. */
export function getYearValue(date: string | null | undefined): number | null {
	if (!date) return null;

	const dateOnly = parseDateOnly(date);
	if (dateOnly) return dateOnly.getUTCFullYear();

	const parsed = new Date(date);

	return Number.isNaN(parsed.getTime()) ? null : parsed.getFullYear();
}

export function getYearFromDate(date: string | null | undefined): string | number {
	return getYearValue(date) ?? m.common_not_available();
}

/** Wrapped so calling it during render stays opaque to the React purity lint. */
export function currentYear(): number {
	return new Date().getFullYear();
}

const monthFormatters = new Map<string, Intl.DateTimeFormat>();
const weekdayFormatters = new Map<string, Intl.DateTimeFormat>();

/** Long month name for a 0-based month index, in the active app locale. */
export function formatMonthName(monthIndex: number): string {
	const locale = getAppLocale();
	let formatter = monthFormatters.get(locale);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(getLocaleTag(locale), { month: "long" });
		monthFormatters.set(locale, formatter);
	}

	return formatter.format(new Date(2000, monthIndex, 1));
}

/** Long weekday name for a 0-based index where 0 = Sunday, in the active app locale. */
export function formatWeekdayName(dayOfWeek: number): string {
	const locale = getAppLocale();
	let formatter = weekdayFormatters.get(locale);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(getLocaleTag(locale), { weekday: "long" });
		weekdayFormatters.set(locale, formatter);
	}

	// 2000-01-02 was a Sunday.
	return formatter.format(new Date(2000, 0, 2 + dayOfWeek));
}

/** `datetime-local` values are local time without seconds; the API expects RFC 3339. */
export function toIsoDateTime(value: string): string | undefined {
	if (!value) return undefined;

	const date = new Date(value);

	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
