import { cn } from "cn";
import { Download, Megaphone, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { type ChangeEvent, lazy, type ReactNode, type RefObject, Suspense } from "react";
import type { settingsPlanRows, settingsPlanSummary } from "@/client/hooks/use-admin-maintenance";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminSearch, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { AnnouncementEditor } from "./components/announcement-editor";
import { ConfirmPreviewDialog } from "./components/confirm-preview-dialog";
import { NotificationSettingsForm } from "./components/notification-settings-form";
import { RemoteAccessCard } from "./components/remote-access-card";
import { SettingsGroupView } from "./components/settings-group-view";
import type { PendingSettingsPreview } from "./settings-import";
import type { SettingsTabDescriptor } from "./settings-tabs";

const LazyPluginTabTriggers = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabTriggers };
});
const LazyPluginTabContents = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabContents };
});

export function SettingsHeaderActions({
	searchQuery,
	setSearchQuery,
	importInputRef,
	isImporting,
	isPreviewingImport,
	isResetting,
	isUpdating,
	isPreviewingReset,
	isLoading,
	isFetching,
	onExport,
	onImportFile,
	onResetAll,
	onRefresh,
}: {
	searchQuery: string;
	setSearchQuery: (value: string) => void;
	importInputRef: RefObject<HTMLInputElement | null>;
	isImporting: boolean;
	isPreviewingImport: boolean;
	isResetting: boolean;
	isUpdating: boolean;
	isPreviewingReset: boolean;
	isLoading: boolean;
	isFetching: boolean;
	onExport: () => void;
	onImportFile: (event: ChangeEvent<HTMLInputElement>) => void;
	onResetAll: () => Promise<void>;
	onRefresh: () => void;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<AdminSearch
				value={searchQuery}
				onChange={setSearchQuery}
				placeholder={m.admin_settings_search_placeholder()}
				className="w-full sm:max-w-xs"
			/>
			<Button variant="outline" size="sm" disabled={isImporting || isPreviewingImport} onClick={() => importInputRef.current?.click()}>
				<Upload className="size-4" />
				{m.admin_settings_import()}
			</Button>
			<Button variant="outline" size="sm" onClick={onExport}>
				<Download className="size-4" />
				{m.admin_settings_export()}
			</Button>
			<input ref={importInputRef} type="file" accept="application/json,.json" className="hidden" onChange={onImportFile} />
			<ConfirmAction
				trigger={
					<Button variant="destructive-outline" size="sm" disabled={isResetting || isUpdating || isPreviewingReset}>
						<RotateCcw className="size-4" />
						{m.admin_settings_restore_all()}
					</Button>
				}
				title={m.admin_settings_restore_all_confirm()}
				description={m.admin_settings_factory_reset_notice()}
				confirmLabel={m.admin_settings_reset_everything()}
				onConfirm={onResetAll}
			/>

			<Button variant="outline" size="sm" disabled={isLoading || isFetching} onClick={onRefresh}>
				<RefreshCw className={cn("size-4", { "animate-spin": isFetching })} />
				{m.common_refresh()}
			</Button>
		</div>
	);
}

export function SettingsPreviewDialog({
	pending,
	rows,
	summary,
	onApply,
	onDismiss,
}: {
	pending: PendingSettingsPreview | null;
	rows: ReturnType<typeof settingsPlanRows>;
	summary: ReturnType<typeof settingsPlanSummary>;
	onApply: (confirmToken: string) => Promise<unknown>;
	onDismiss: () => void;
}) {
	const notice: ReactNode = (
		<>
			{summary.invalid > 0 && (
				<p className="text-warning text-xs" role="status">
					{m.maintenance_preview_invalid_notice()}
				</p>
			)}
			{rows.some((row) => row.status === "secret-redacted") && (
				<p className="text-warning text-xs" role="status">
					{m.maintenance_preview_redacted_notice()}
				</p>
			)}
		</>
	);

	return (
		<ConfirmPreviewDialog
			open={pending !== null}
			onOpenChange={(open) => {
				if (!open) onDismiss();
			}}
			title={pending?.action === "settings-import" ? m.admin_settings_import_preview_title() : m.admin_settings_reset_preview_title()}
			description={
				pending?.action === "settings-import" ? m.admin_settings_import_preview_description() : m.admin_settings_reset_preview_description()
			}
			rows={rows}
			summary={summary}
			notice={notice}
			confirmToken={pending?.preview.confirmToken}
			expiresAt={pending?.preview.expiresAt}
			onApply={onApply}
		/>
	);
}

export function SettingsTabList({ descriptors }: { descriptors: SettingsTabDescriptor[] }) {
	return (
		<TabsList size="lg" className="max-w-full lg:sticky lg:top-20 lg:w-56 lg:shrink-0 lg:self-start">
			<TabsTrigger value="announcement" size="comfortable">
				<Megaphone className="size-3.5" />
				<span>{m.admin_announcement_tab()}</span>
			</TabsTrigger>
			{descriptors.map((descriptor) => {
				const Icon = descriptor.icon;

				return (
					<TabsTrigger key={descriptor.value} value={descriptor.value} size="comfortable">
						<Icon className="size-3.5" />
						<span>{descriptor.label}</span>
					</TabsTrigger>
				);
			})}
			{/* PLUGIN TABS (host settings) — render nothing when there is no contribution */}
			<Suspense fallback={null}>
				<LazyPluginTabTriggers host="settings" />
			</Suspense>
		</TabsList>
	);
}

export function SettingsTabPanels({
	descriptors,
	searchQuery,
	onSave,
	onResetKeys,
	isSaving,
	isResetting,
}: {
	descriptors: SettingsTabDescriptor[];
	searchQuery: string;
	onSave: (updates: Record<string, unknown>) => Promise<unknown>;
	onResetKeys: (keys: string[]) => Promise<unknown>;
	isSaving: boolean;
	isResetting: boolean;
}) {
	return (
		<>
			<TabsContent value="announcement">
				<AdminSection title={m.admin_announcement_heading()}>
					<AnnouncementEditor />
				</AdminSection>
			</TabsContent>

			{descriptors.map((descriptor) => (
				<TabsContent key={descriptor.value} value={descriptor.value}>
					<AdminSection title={descriptor.title} description={descriptor.description}>
						{descriptor.isNotifications ? (
							<NotificationSettingsForm
								searchQuery={searchQuery}
								items={descriptor.items}
								onSave={onSave}
								onResetKeys={onResetKeys}
								isSaving={isSaving}
								isResetting={isResetting}
							/>
						) : (
							<SettingsGroupView
								searchQuery={searchQuery}
								items={descriptor.items}
								onSave={onSave}
								onResetKeys={onResetKeys}
								isSaving={isSaving}
								isResetting={isResetting}
							/>
						)}
					</AdminSection>
					{descriptor.value === "network" && (
						<AdminSection title={m.admin_settings_remote_access()} description={m.admin_settings_remote_ready_hint()}>
							<RemoteAccessCard />
						</AdminSection>
					)}
				</TabsContent>
			))}

			<Suspense fallback={null}>
				<LazyPluginTabContents host="settings" />
			</Suspense>
		</>
	);
}
