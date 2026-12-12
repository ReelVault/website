import { m } from "@/paraglide/messages";
import { getDateTimeFormatter, internFormatterOptions } from "@/utils/format-utils";

const LOG_TIME_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ hour: "2-digit", minute: "2-digit", second: "2-digit" });
const AUDIT_DATE_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({ dateStyle: "short", timeStyle: "short" });

export const logTimeFormatter = {
	format(date?: Date | number): string {
		return getDateTimeFormatter(LOG_TIME_OPTIONS).format(date);
	},
};

export const auditDateFormatter = {
	format(date?: Date | number): string {
		return getDateTimeFormatter(AUDIT_DATE_OPTIONS).format(date);
	},
};

export function formatUptime(seconds: number) {
	const days = Math.floor(seconds / 86400);
	const hours = Math.floor((seconds % 86400) / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	if (days > 0) return `${days}d ${hours}h ${minutes}m`;

	if (hours > 0) return `${hours} ${m.common_hours_short()} ${minutes} min`;

	return `${minutes} min`;
}
