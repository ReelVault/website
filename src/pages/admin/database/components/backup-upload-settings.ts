import { isRecord } from "@/utils/type-guards";

export const BACKUP_UPLOAD_ENABLED_KEY = "system.database.backupUploadEnabled";
const BACKUP_UPLOAD_MAX_BYTES_KEY = "system.database.backupUploadMaxBytes";
/** Mirrors the server default (`system.database.backupUploadMaxBytes`) while settings load. */
const DEFAULT_BACKUP_UPLOAD_MAX_BYTES = 2 * 1024 ** 3;

function settingItems(settings: unknown): Array<Record<string, unknown>> {
	if (!isRecord(settings)) return [];

	return Object.values(settings).flatMap((group) => (Array.isArray(group) ? group.filter((item) => isRecord(item)) : []));
}

export function readBackupUploadSettings(settings: unknown): {
	enabled: boolean;
	maxBytes: number;
} {
	const items = settingItems(settings);
	const enabledItem = items.find((item) => item.key === BACKUP_UPLOAD_ENABLED_KEY);
	const maxItem = items.find((item) => item.key === BACKUP_UPLOAD_MAX_BYTES_KEY);
	const maxBytes = typeof maxItem?.value === "number" && Number.isFinite(maxItem.value) ? maxItem.value : DEFAULT_BACKUP_UPLOAD_MAX_BYTES;

	return { enabled: enabledItem?.value === true, maxBytes };
}
