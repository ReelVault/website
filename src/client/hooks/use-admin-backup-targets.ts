import type { BackupTarget } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { BACKUP_TARGETS_SETTING_KEY } from "@/pages/admin/database/components/backup-target-utils";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { translateCode } from "@/utils/translate-error";

import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";
import { useAdminSettings } from "./use-admin-settings";

function reportResult(action: "test" | "run", id: string, ok: boolean, code: string | null): void {
	if (ok) {
		toast.success(action === "test" ? m.admin_backup_targets_test_ok({ id }) : m.admin_backup_targets_run_ok({ id }));

		return;
	}

	toast.error(m.admin_backup_targets_action_failed({ id }), {
		description: translateCode(code, m.admin_backup_targets_unknown_failure()),
	});
}

function settingJson(value: unknown): string {
	if (!Array.isArray(value)) return "[]";

	const items: unknown[] = value;
	for (const item of items) {
		if (typeof item !== "object" || item === null || !("key" in item) || item.key !== BACKUP_TARGETS_SETTING_KEY) continue;
		if (!("value" in item)) continue;

		const setting = item.value;
		if (typeof setting === "string") return setting;
	}

	return "[]";
}

/** Targets are configured as a JSON setting; the read model is redacted by the server. */
export function useAdminBackupTargets() {
	const queryClient = useQueryClient();
	const { settings, updateSettings, isUpdating } = useAdminSettings();

	const targetsQuery = useQuery({
		queryKey: adminKeys.backupTargets(),
		queryFn: () => reelvault.admin.database.listBackupTargets(),
		staleTime: 60_000,
	});

	const rawSetting = settingJson(settings === undefined ? [] : Object.values(settings).flat());

	const saveTargets = async (targets: BackupTarget[]) => {
		await updateSettings({ [BACKUP_TARGETS_SETTING_KEY]: JSON.stringify(targets) });
		await queryClient.invalidateQueries({ queryKey: adminKeys.backupTargets() });
	};

	const testMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.database.testBackupTarget(id),
		onSuccess: async (result) => {
			reportResult("test", result.id, result.ok, result.code);
			await queryClient.invalidateQueries({ queryKey: adminKeys.backupTargets() });
		},
		onError: (error) => toastError(m.admin_backup_targets_test_failed(), error),
	});

	const runMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.database.runBackupTarget(id),
		onSuccess: async (result) => {
			reportResult("run", result.id, result.ok, result.code);
			await queryClient.invalidateQueries({ queryKey: adminKeys.backupTargets() });
		},
		onError: (error) => toastError(m.admin_backup_targets_run_failed(), error),
	});

	return {
		targets: targetsQuery.data ?? [],
		targetsQuery,
		rawSetting,
		saveTargets,
		isSavingSettings: isUpdating,
		testMutation,
		runMutation,
	};
}
