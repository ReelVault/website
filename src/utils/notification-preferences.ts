/** Notification categories the server recognizes; a profile cannot opt out of security notices. */
export const NOTIFICATION_CATEGORIES = ["library", "playback", "system", "plugins", "security"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
export type MutableNotificationCategory = Exclude<NotificationCategory, "security">;

export const MUTABLE_NOTIFICATION_CATEGORIES = NOTIFICATION_CATEGORIES.filter(
	(category): category is MutableNotificationCategory => category !== "security",
);

/** Reads the comma-separated `mutedNotificationTypes` preference, ignoring blank and duplicate entries. */
export function parseMutedNotificationTypes(value: string): string[] {
	return [
		...new Set(
			value
				.split(",")
				.map((type) => type.trim())
				.filter((type) => type.length > 0),
		),
	];
}

/**
 * Applies one category toggle to the stored preference. Unrelated muted notification
 * types are preserved; `security` is always removed because critical notices bypass opt-out.
 */
export function setNotificationCategoryMuted(value: string, category: NotificationCategory, muted: boolean): string {
	const next = parseMutedNotificationTypes(value).filter((type) => type !== "security" && type !== category);
	if (muted && category !== "security") next.push(category);

	return next.join(",");
}
