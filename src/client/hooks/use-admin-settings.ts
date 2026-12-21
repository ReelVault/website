import type {
	ImportSystemSettings,
	MaintenanceConfirmBody,
	ResetSystemSettings,
	SystemSettingsGrouped,
	UpdateSystemSettings,
} from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { adminKeys, adminSettingsKeys } from "../utils/query-keys";

export function useAdminSettings({ enabled = true }: { enabled?: boolean } = {}) {
	const queryClient = useQueryClient();

	const query = useQuery({
		queryKey: adminSettingsKeys.list(),
		queryFn: () => reelvault.admin.settings.get(),
		staleTime: 600_000,
		enabled,
	});

	const applySettings = (message: () => string) => async (data: SystemSettingsGrouped) => {
		toast.success(message());
		queryClient.setQueryData(adminSettingsKeys.list(), data);
		// Changing ffmpeg.* (e.g. hwaccel) re-initializes capabilities on the server.
		await queryClient.invalidateQueries({ queryKey: adminKeys.ffmpegCapabilities() });
	};

	const updateSettingsMutation = useMutation({
		mutationFn: async (updates: UpdateSystemSettings) => {
			return await reelvault.admin.settings.update(updates);
		},
		onSuccess: applySettings(m.hooks_server_settings_saved),
		onError: (error) => {
			console.error("Failed to update settings", error);
			toastError(m.toast_settings_save_error(), error);
		},
	});

	const previewImportMutation = useMutation({
		mutationFn: async (body: ImportSystemSettings) => await reelvault.admin.settings.previewSettingsImport(body),
		onError: (error) => {
			console.error("Failed to preview settings import", error);
			toastError(m.toast_settings_import_error(), error);
		},
	});

	const importSettingsMutation = useMutation({
		mutationFn: async (body: ImportSystemSettings & MaintenanceConfirmBody) => await reelvault.admin.settings.importSystemSettings(body),
		onSuccess: applySettings(m.toast_settings_imported),
		onError: (error) => {
			console.error("Failed to import settings", error);
			toastError(m.toast_settings_import_error(), error);
		},
	});

	const previewResetMutation = useMutation({
		mutationFn: async (body: ResetSystemSettings | undefined) => await reelvault.admin.settings.previewSettingsReset(body),
		onError: (error) => {
			console.error("Failed to preview settings reset", error);
			toastError(m.toast_settings_restore_error(), error);
		},
	});

	const resetSettingsMutation = useMutation({
		mutationFn: async (body: ResetSystemSettings & Partial<MaintenanceConfirmBody> = {}) =>
			await reelvault.admin.settings.resetSystemSettings(body),
		onSuccess: applySettings(m.toast_settings_restored),
		onError: (error) => {
			console.error("Failed to reset settings", error);
			toastError(m.toast_settings_restore_error(), error);
		},
	});

	return {
		settings: query.data,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		error: query.error,
		refetch: query.refetch,
		updateSettings: updateSettingsMutation.mutateAsync,
		isUpdating: updateSettingsMutation.isPending,
		resetSettings: resetSettingsMutation.mutateAsync,
		isResetting: resetSettingsMutation.isPending,
		previewReset: previewResetMutation.mutateAsync,
		isPreviewingReset: previewResetMutation.isPending,
		exportSettings: () => reelvault.admin.settings.exportSystemSettings(),
		importSettings: importSettingsMutation.mutateAsync,
		isImporting: importSettingsMutation.isPending,
		previewImport: previewImportMutation.mutateAsync,
		isPreviewingImport: previewImportMutation.isPending,
	};
}
