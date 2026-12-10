import type { Notification } from "@reelvault/sdk";
import type { LucideIcon } from "lucide-react";
import { CheckCircle2, CircleAlert, Info, Library, Settings, Tv } from "lucide-react";
import { m } from "@/paraglide/messages";
import { translateCoreKey } from "@/utils/translate-core";

/** Converts an unknown JSON field to display text, tolerating only primitives. */
function fieldToText(value: unknown) {
	if (typeof value === "string") return value;

	if (typeof value === "number") return value;

	return "";
}

function fieldToNumber(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Digest samples are server-bounded labels; show the first few without inventing text. */
function sampleToText(value: unknown): string {
	if (!Array.isArray(value)) return "";

	return value
		.filter((item): item is string => typeof item === "string" && item.trim() !== "")
		.slice(0, 3)
		.join(", ");
}

function digestBody(
	count: number,
	sample: string,
	withSample: (input: { count: number; sample: string }) => string,
	withoutSample: (input: { count: number }) => string,
) {
	return sample === "" ? withoutSample({ count }) : withSample({ count, sample });
}

/** Digest notifications share one shape: a title plus a count and an optional sample list. */
function digestNotificationText(notification: Notification): { title: string; body: string | null } | null {
	if (notification.type === "new_episode_digest") {
		const showTitle = fieldToText(notification.data.showTitle);
		const title = showTitle === "" ? m.notification_type_new_episode() : m.notification_new_episode_digest_title({ showTitle });
		const body = digestBody(
			fieldToNumber(notification.data.count),
			sampleToText(notification.data.sample),
			(params) => m.notification_new_episode_digest_body(params),
			(params) => m.notification_new_episode_digest_body_no_sample(params),
		);

		return { title, body };
	}

	if (notification.type === "library_added_digest") {
		const libraryTitle = fieldToText(notification.data.libraryTitle);
		const title = libraryTitle === "" ? m.notification_type_library_changes() : m.notification_library_changes_title({ libraryTitle });
		const body = digestBody(
			fieldToNumber(notification.data.count),
			sampleToText(notification.data.sample),
			(params) => m.notification_library_changes_body(params),
			(params) => m.notification_library_changes_body_no_sample(params),
		);

		return { title, body };
	}

	if (notification.type === "notification_digest") {
		const body = digestBody(
			fieldToNumber(notification.data.count),
			sampleToText(notification.data.sample),
			(params) => m.notification_summary_body(params),
			(params) => m.notification_summary_body_no_sample(params),
		);

		return { title: m.notification_summary_title(), body };
	}

	return null;
}

function backupNotificationText(notification: Notification): { title: string; body: string | null } | null {
	if (notification.type === "backup_verification_failed") {
		const fileName = fieldToText(notification.data.fileName);
		const reason = fieldToText(notification.data.reason);
		const body =
			fileName === "" && reason === ""
				? null
				: m.notification_backup_verification_failed_body({ fileName: String(fileName), reason: String(reason) });

		return { title: m.notification_backup_verification_failed(), body };
	}

	if (notification.type === "backup_stale") {
		return { title: m.notification_backup_stale(), body: m.notification_backup_stale_body() };
	}

	return null;
}

/**
 * Resolves localized notification title and body.
 * Server stores template key + interpolation data for structured types.
 */
export function getNotificationText(notification: Notification): { title: string; body: string | null } {
	const digest = digestNotificationText(notification);
	if (digest !== null) return digest;

	const backup = backupNotificationText(notification);
	if (backup !== null) return backup;

	if (notification.type === "new_episode") {
		const data = notification.data;
		const title = m.notification_new_episode({ showTitle: fieldToText(data.showTitle) });
		const episodeTitle =
			typeof data.episodeTitle === "string" && data.episodeTitle ? m.notification_episode_title_quoted({ title: data.episodeTitle }) : "";
		const seasonNumber = fieldToText(data.seasonNumber);
		const episodeNumber = fieldToText(data.episodeNumber);
		const body = m.notification_new_episode_body({ seasonNumber, episodeNumber, episodeTitle });

		return { title, body };
	}

	if (notification.type === "library_added") {
		const libraryTitle = fieldToText(notification.data.libraryTitle);
		const itemTitle = fieldToText(notification.data.title);
		let title = m.notification_type_library_changes();
		if (libraryTitle !== "") {
			title =
				notification.data.change === "changed"
					? m.notification_library_changed({ libraryTitle })
					: m.notification_library_added({ libraryTitle });
		}

		return { title, body: itemTitle === "" ? null : String(itemTitle) };
	}

	if (notification.type === "update_available") {
		const version = fieldToText(notification.data.version);

		return {
			title:
				notification.data.component === "web"
					? m.notification_update_available_web({ version })
					: m.notification_update_available_server({ version }),
			body: null,
		};
	}

	if (notification.type === "worker_failed") {
		const workerId = fieldToText(notification.data.workerId);

		return { title: m.notifications_title_worker_failed(), body: m.notification_worker_failed({ workerId }) };
	}

	if (notification.type === "update_failed") {
		const component = fieldToText(notification.data.component);

		return { title: m.notifications_title_update_failed(), body: m.notification_update_failed({ component }) };
	}

	if (notification.type === "resource_alert") {
		const title = resourceAlertText(notification);

		if (title !== null) return { title, body: null };
	}

	if (notification.title.startsWith("notification.")) {
		const typeLabel = notificationTypeLabel(notification.type);

		return { title: typeLabel === notification.type ? m.notification_unknown_title() : typeLabel, body: notification.message ?? null };
	}

	return { title: notification.title, body: notification.message ?? null };
}

/**
 * Memory/disk alerts arrive with the server's message key in `title`
 * (`system.memory_high`) and the reading in `data.percent`, not with display
 * text. Anything else falls through to the raw `title`.
 */
function resourceAlertText(notification: Notification): string | null {
	const percent = Number(notification.data.percent);
	const translated = translateCoreKey(notification.title, { percent: Number.isFinite(percent) ? Math.round(percent) : "" });

	return translated === notification.title ? null : translated;
}

export function getNotificationIcon(type: string): LucideIcon {
	if (type === "security") return CircleAlert;

	if (type === "update" || type === "update_available") return CheckCircle2;

	if (type === "worker_failed" || type === "update_failed" || type === "resource_alert" || type === "backup_verification_failed") {
		return CircleAlert;
	}

	if (type === "backup_stale") return CircleAlert;

	if (type === "system") return Settings;

	if (type === "new_episode" || type === "new_episode_digest") return Tv;

	if (type === "library_added" || type === "library_added_digest") return Library;

	return Info;
}

type NotificationColorClass =
	| "bg-destructive/10 text-destructive"
	| "bg-success/10 text-success"
	| "bg-warning/10 text-warning"
	| "bg-primary/10 text-primary";

export function getNotificationColor(type: string): NotificationColorClass {
	if (type === "security") return "bg-destructive/10 text-destructive";

	if (type === "update" || type === "update_available") return "bg-success/10 text-success";

	if (type === "new_episode" || type === "new_episode_digest") return "bg-warning/10 text-warning";

	if (type === "worker_failed" || type === "update_failed" || type === "resource_alert" || type === "backup_verification_failed") {
		return "bg-destructive/10 text-destructive";
	}

	if (type === "backup_stale") return "bg-warning/10 text-warning";

	return "bg-primary/10 text-primary";
}

const NOTIFICATION_TYPE_LABELS: Record<string, () => string> = {
	backup_stale: () => m.notification_type_backup_stale(),
	backup_verification_failed: () => m.notification_type_backup_verification_failed(),
	library_added: () => m.notification_type_library_changes(),
	library_added_digest: () => m.notification_type_library_changes(),
	new_episode: () => m.notification_type_new_episode(),
	new_episode_digest: () => m.notification_type_new_episode(),
	notification_digest: () => m.notification_type_notification_digest(),
	update_available: () => m.notification_type_update_available(),
	update_failed: () => m.notification_type_update_failed(),
	worker_failed: () => m.notification_type_worker_failed(),
	resource_alert: () => m.notification_type_resource_alert(),
	notification_channel_failed: () => m.notification_type_notification_channel_failed(),
	system: () => m.notification_type_system(),
	security: () => m.notification_type_security(),
};

/** A readable name for a notification type; plugin-defined types fall back to their identifier. */
export function notificationTypeLabel(type: string): string {
	return NOTIFICATION_TYPE_LABELS[type]?.() ?? type;
}
