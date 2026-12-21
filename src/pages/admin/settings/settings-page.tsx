import { useNavigate, useSearch } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { type ChangeEvent, useRef, useState, ViewTransition } from "react";

import { settingsPlanRows, settingsPlanSummary } from "@/client/hooks/use-admin-maintenance";
import { useAdminSettings } from "@/client/hooks/use-admin-settings";
import { useAdminSettingsResetNotice } from "@/client/hooks/use-admin-settings-reset-notice";
import { AppErrorState } from "@/components/app-states";
import { Tabs } from "@/components/ui/tabs";
import { detach } from "@/lib/detach";
import { AdminPageHeader, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { runTransition } from "@/utils/view-transitions";

import { SettingsResetNotice } from "./components/settings-reset-notice";
import { downloadSettingsExport, type PendingSettingsPreview, readSettingsFile } from "./settings-import";
import { SettingsHeaderActions, SettingsPreviewDialog, SettingsTabList, SettingsTabPanels } from "./settings-page-parts";
import { buildSettingsTabs, DEFAULT_SETTINGS_TAB, SETTINGS_TABS } from "./settings-tabs";

export default function AdminSettingsPage() {
	const {
		settings,
		isLoading,
		isFetching,
		error,
		refetch,
		updateSettings,
		isUpdating,
		resetSettings,
		isResetting,
		previewReset,
		isPreviewingReset,
		exportSettings,
		importSettings,
		isImporting,
		previewImport,
		isPreviewingImport,
	} = useAdminSettings();
	const { notice: resetNotice, acknowledge: acknowledgeResetNotice, isAcknowledging } = useAdminSettingsResetNotice();
	const importInputRef = useRef<HTMLInputElement>(null);
	const { tab } = useSearch({ from: "/admin/settings" });
	const navigate = useNavigate({ from: "/admin/settings" });
	// The query is transient UI state: it filters whichever section is open and survives tab switches.
	const [searchQuery, setSearchQuery] = useState("");
	const [pendingPreview, setPendingPreview] = useState<PendingSettingsPreview | null>(null);
	const activeTab = SETTINGS_TABS.find((candidate) => candidate === tab) ?? DEFAULT_SETTINGS_TAB;
	const setActiveTab = (next: string) => {
		detach(navigate({ search: (prev) => ({ ...prev, tab: next === DEFAULT_SETTINGS_TAB ? undefined : next }), replace: true }));
	};

	const handleSave = (updates: Record<string, unknown>) => updateSettings(updates);

	const previewResetSettings = async (keys?: string[]) => {
		const body = keys && keys.length > 0 ? { keys } : undefined;
		try {
			const preview = await previewReset(body);
			setPendingPreview({ action: "settings-reset", body, preview });
		} catch {
			// Toast is handled by the hook.
		}
	};
	const handleResetKeys = (keys: string[]) => previewResetSettings(keys);
	const handleResetAll = () => previewResetSettings();

	const applyPendingPreview = async (confirmToken: string) => {
		const pending = pendingPreview;
		if (!pending) return;

		if (pending.action === "settings-import") {
			await importSettings({ ...pending.body, confirmToken });
		} else {
			await resetSettings({ ...pending.body, confirmToken });
		}
		setPendingPreview(null);
	};

	const plan: unknown = pendingPreview?.preview.plan;
	const planRows = settingsPlanRows(plan);
	const planSummary = settingsPlanSummary(plan);
	const settingsTabs = buildSettingsTabs(settings);

	const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
		detach(async () => {
			const pending = await readSettingsFile(event, previewImport);
			if (pending) setPendingPreview(pending);
		});
	};

	// The header above paints in every state; only this body swaps below it.
	let settingsContent: React.ReactNode;
	if (error && settings === undefined) {
		settingsContent = <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	} else if (isLoading || !settings) {
		settingsContent = (
			<div className="flex h-64 items-center justify-center">
				<RefreshCw className="text-muted-foreground size-6 animate-spin" />
			</div>
		);
	} else {
		settingsContent = (
			<div className="flex flex-col gap-4">
				{error && <EditorMessage message={m.admin_settings_failed_to_fetch()} onRetry={() => detach(refetch())} />}
				<Tabs
					value={activeTab}
					orientation="vertical"
					onValueChange={(value: string) => runTransition("tab", () => setActiveTab(value))}
					className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8"
				>
					<SettingsTabList descriptors={settingsTabs} />

					{/* Panels — animated only on tab change (addTransitionType "tab"). */}
					<ViewTransition update={{ default: "none", tab: "auto" }}>
						<SettingsTabPanels
							descriptors={settingsTabs}
							searchQuery={searchQuery}
							onSave={handleSave}
							onResetKeys={handleResetKeys}
							isSaving={isUpdating}
							isResetting={isResetting}
						/>
					</ViewTransition>
				</Tabs>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader title={m.admin_settings_heading()}>
				<SettingsHeaderActions
					searchQuery={searchQuery}
					setSearchQuery={setSearchQuery}
					importInputRef={importInputRef}
					isImporting={isImporting}
					isPreviewingImport={isPreviewingImport}
					isResetting={isResetting}
					isUpdating={isUpdating}
					isPreviewingReset={isPreviewingReset}
					isLoading={isLoading}
					isFetching={isFetching}
					onExport={() => detach(downloadSettingsExport(exportSettings))}
					onImportFile={handleImportFile}
					onResetAll={handleResetAll}
					onRefresh={() => detach(refetch())}
				/>
			</AdminPageHeader>

			{resetNotice && (
				<SettingsResetNotice
					notice={resetNotice}
					isAcknowledging={isAcknowledging}
					onAcknowledge={() => detach(acknowledgeResetNotice())}
				/>
			)}

			<SettingsPreviewDialog
				pending={pendingPreview}
				rows={planRows}
				summary={planSummary}
				onApply={applyPendingPreview}
				onDismiss={() => setPendingPreview(null)}
			/>

			{settingsContent}
		</div>
	);
}
