import type { ImportSystemSettings, MaintenancePreviewResponse, ResetSystemSettings } from "@reelvault/sdk";
import type { ChangeEvent } from "react";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

export type PendingSettingsPreview =
	| { action: "settings-import"; body: ImportSystemSettings; preview: MaintenancePreviewResponse }
	| { action: "settings-reset"; body: ResetSystemSettings | undefined; preview: MaintenancePreviewResponse };

/** A file this page may import: the settings export, version 1, with its settings object. */
function isSettingsExport(value: unknown): value is ImportSystemSettings {
	if (typeof value !== "object" || value === null) return false;

	return (
		Reflect.get(value, "format") === "reelvault.settings" &&
		Reflect.get(value, "formatVersion") === 1 &&
		typeof Reflect.get(value, "settings") === "object"
	);
}

export async function downloadSettingsExport(exportSettings: () => Promise<unknown>): Promise<void> {
	try {
		const exported = await exportSettings();
		const url = URL.createObjectURL(new Blob([`${JSON.stringify(exported, null, 2)}\n`], { type: "application/json" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = "reelvault-settings.json";
		link.click();
		URL.revokeObjectURL(url);
	} catch (exportError) {
		toastError(m.toast_settings_export_error(), exportError);
	}
}

export async function readSettingsFile(
	event: ChangeEvent<HTMLInputElement>,
	previewImport: (body: ImportSystemSettings) => Promise<MaintenancePreviewResponse>,
): Promise<PendingSettingsPreview | null> {
	const file = event.target.files?.[0];
	event.target.value = "";
	if (!file) return null;

	let parsed: unknown;
	try {
		parsed = JSON.parse(await file.text());
	} catch {
		toast.error(m.admin_settings_import_invalid());

		return null;
	}
	if (!isSettingsExport(parsed)) {
		toast.error(m.admin_settings_import_invalid());

		return null;
	}

	try {
		const preview = await previewImport(parsed);

		return { action: "settings-import", body: parsed, preview };
	} catch {
		// Toast is handled by hook
		return null;
	}
}
