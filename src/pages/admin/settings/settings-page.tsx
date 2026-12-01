import type { ImportSystemSettings, MaintenancePreviewResponse, ResetSystemSettings, SystemSettingItemView } from "@reelvault/sdk";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import {
	Activity,
	Bell,
	Bookmark,
	Clapperboard,
	Cpu,
	Download,
	FolderSearch,
	Globe,
	Image as ImageIcon,
	type LucideIcon,
	Megaphone,
	RefreshCw,
	RotateCcw,
	Settings,
	Sliders,
	Tv,
	Upload,
	UserCheck,
} from "lucide-react";
import { type ChangeEvent, lazy, Suspense, useRef, useState, ViewTransition } from "react";
import { settingsPlanRows, settingsPlanSummary } from "@/client/hooks/use-admin-maintenance";
import { useAdminSettings } from "@/client/hooks/use-admin-settings";
import { AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSearch, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { runTransition } from "@/utils/view-transitions";
import { AnnouncementEditor } from "./components/announcement-editor";
import { ConfirmPreviewDialog } from "./components/confirm-preview-dialog";
import { NotificationSettingsForm } from "./components/notification-settings-form";
import { RemoteAccessCard } from "./components/remote-access-card";
import { SettingsGroupView } from "./components/settings-group-view";

const LazyPluginTabTriggers = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabTriggers };
});
const LazyPluginTabContents = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabContents };
});

/** Compact pills in the mobile scroll row, comfortable full-width rows in the desktop nav column. */
const SETTINGS_TABS = [
	"announcement",
	"resources",
	"workers",
	"streaming",
	"scanning",
	"images",
	"markers",
	"trickplay",
	"playback_defaults",
	"downloads",
	"network",
	"notifications",
	"system",
] as const;
const DEFAULT_SETTINGS_TAB = "resources";

interface SettingsTabDescriptor {
	value: (typeof SETTINGS_TABS)[number];
	icon: LucideIcon;
	label: string;
	title: string;
	description: string;
	items: SystemSettingItemView[];
	isNotifications?: boolean;
}

/** A file this page may import: the settings export, version 1, with its settings object. */
function isSettingsExport(value: unknown): value is ImportSystemSettings {
	if (typeof value !== "object" || value === null) return false;

	return (
		Reflect.get(value, "format") === "reelvault.settings" &&
		Reflect.get(value, "formatVersion") === 1 &&
		typeof Reflect.get(value, "settings") === "object"
	);
}

type PendingSettingsPreview =
	| { action: "settings-import"; body: ImportSystemSettings; preview: MaintenancePreviewResponse }
	| { action: "settings-reset"; body: ResetSystemSettings | undefined; preview: MaintenancePreviewResponse };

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
		const body: ResetSystemSettings | undefined = keys && keys.length > 0 ? { keys } : undefined;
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
	const notificationItems = settings?.system.filter((item) => item.key.startsWith("notifications.")) ?? [];
	const systemItems = settings?.system.filter((item) => !item.key.startsWith("notifications.")) ?? [];
	const settingsTabs: SettingsTabDescriptor[] = [
		{
			value: "resources",
			icon: Cpu,
			label: m.admin_settings_cpu_section(),
			title: m.admin_settings_smart_resources(),
			description: m.admin_settings_cpu_profile_description(),
			items: settings?.resources ?? [],
		},
		{
			value: "workers",
			icon: Activity,
			label: m.admin_settings_tab_workers(),
			title: m.admin_settings_background_queues(),
			description: m.admin_settings_scheduler_description(),
			items: settings?.workers ?? [],
		},
		{
			value: "streaming",
			icon: Tv,
			label: m.admin_settings_tab_streaming(),
			title: m.admin_settings_streaming_hwaccel(),
			description: m.admin_settings_transcoding_engine_description(),
			items: settings?.streaming ?? [],
		},
		{
			value: "scanning",
			icon: FolderSearch,
			label: m.admin_settings_tab_scanning(),
			title: m.admin_settings_scanning_formats(),
			description: m.admin_settings_indexing_description(),
			items: settings?.scanning ?? [],
		},
		{
			value: "images",
			icon: ImageIcon,
			label: m.admin_settings_tab_images(),
			title: m.admin_settings_images_section(),
			description: m.admin_settings_webp_description(),
			items: settings?.images ?? [],
		},
		{
			value: "markers",
			icon: Bookmark,
			label: m.admin_settings_tab_markers(),
			title: m.admin_settings_markers_section(),
			description: m.admin_settings_markers_description(),
			items: settings?.markers ?? [],
		},
		{
			value: "trickplay",
			icon: Clapperboard,
			label: m.admin_settings_tab_trickplay(),
			title: m.admin_settings_trickplay_section(),
			description: m.admin_settings_trickplay_description(),
			items: settings?.trickplay ?? [],
		},
		{
			value: "playback_defaults",
			icon: UserCheck,
			label: m.admin_settings_tab_player(),
			title: m.admin_settings_default_player_prefs(),
			description: m.admin_settings_new_profile_defaults(),
			items: settings?.playback_defaults ?? [],
		},
		{
			value: "downloads",
			icon: Download,
			label: m.admin_settings_tab_downloads(),
			title: m.admin_settings_downloads_section(),
			description: m.admin_settings_downloads_description(),
			items: settings?.downloads ?? [],
		},
		{
			value: "network",
			icon: Globe,
			label: m.admin_settings_network(),
			title: m.admin_settings_network_section(),
			description: m.admin_settings_domains_description(),
			items: settings?.network ?? [],
		},
		...(notificationItems.length > 0
			? [
					{
						value: "notifications" as const,
						icon: Bell,
						label: m.admin_settings_notifications_tab(),
						title: m.admin_settings_notifications_heading(),
						description: m.admin_settings_notifications_description(),
						items: notificationItems,
						isNotifications: true,
					},
				]
			: []),
		{
			value: "system",
			icon: Sliders,
			label: m.admin_settings_tab_system(),
			title: m.admin_settings_advanced_section(),
			description: m.admin_settings_cache_description(),
			items: systemItems,
		},
	];

	const handleExport = async () => {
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
	};

	const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		let parsed: unknown;
		try {
			parsed = JSON.parse(await file.text());
		} catch {
			toast.error(m.admin_settings_import_invalid());

			return;
		}
		if (!isSettingsExport(parsed)) {
			toast.error(m.admin_settings_import_invalid());

			return;
		}

		try {
			const preview = await previewImport(parsed);
			setPendingPreview({ action: "settings-import", body: parsed, preview });
		} catch {
			// Toast is handled by hook
		}
	};

	if (error) {
		return <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				icon={Settings}
				eyebrow={m.admin_settings_system_management()}
				title={m.admin_settings_heading()}
				description={m.admin_settings_transcoding_description()}
				actions={
					<div className="flex flex-wrap items-center gap-2">
						<AdminSearch
							value={searchQuery}
							onChange={setSearchQuery}
							placeholder={m.admin_settings_search_placeholder()}
							className="w-full sm:max-w-xs"
						/>
						<Button
							variant="outline"
							size="sm"
							disabled={isImporting || isPreviewingImport}
							onClick={() => importInputRef.current?.click()}
						>
							<Upload className="size-4" />
							{m.admin_settings_import()}
						</Button>
						<Button variant="outline" size="sm" onClick={() => detach(handleExport)}>
							<Download className="size-4" />
							{m.admin_settings_export()}
						</Button>
						<input
							ref={importInputRef}
							type="file"
							accept="application/json,.json"
							className="hidden"
							onChange={(event) => detach(() => handleImportFile(event))}
						/>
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
							onConfirm={handleResetAll}
						/>

						<Button variant="outline" size="sm" disabled={isLoading || isFetching} onClick={() => detach(refetch())}>
							<RefreshCw className={cn("size-4", { "animate-spin": isFetching })} />
							{m.common_refresh()}
						</Button>
					</div>
				}
			/>

			<ConfirmPreviewDialog
				open={pendingPreview !== null}
				onOpenChange={(open) => {
					if (!open) setPendingPreview(null);
				}}
				title={
					pendingPreview?.action === "settings-import" ? m.admin_settings_import_preview_title() : m.admin_settings_reset_preview_title()
				}
				description={
					pendingPreview?.action === "settings-import"
						? m.admin_settings_import_preview_description()
						: m.admin_settings_reset_preview_description()
				}
				rows={planRows}
				summary={planSummary}
				notice={
					<>
						{planSummary.invalid > 0 && (
							<p className="text-warning text-xs" role="status">
								{m.maintenance_preview_invalid_notice()}
							</p>
						)}
						{planRows.some((row) => row.status === "secret-redacted") && (
							<p className="text-warning text-xs" role="status">
								{m.maintenance_preview_redacted_notice()}
							</p>
						)}
					</>
				}
				confirmToken={pendingPreview?.preview.confirmToken}
				expiresAt={pendingPreview?.preview.expiresAt}
				onApply={applyPendingPreview}
			/>

			{isLoading || !settings ? (
				<div className="flex h-64 items-center justify-center">
					<RefreshCw className="text-muted-foreground size-6 animate-spin" />
				</div>
			) : (
				<Tabs
					value={activeTab}
					orientation="vertical"
					onValueChange={(value: string) => runTransition("tab", () => setActiveTab(value))}
					className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8"
				>
					<TabsList size="lg" className="max-w-full lg:sticky lg:top-20 lg:w-56 lg:shrink-0 lg:self-start">
						<TabsTrigger value="announcement" size="comfortable">
							<Megaphone className="size-3.5" />
							<span>{m.admin_announcement_tab()}</span>
						</TabsTrigger>
						{settingsTabs.map((descriptor) => {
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

					{/* Panels — animated only on tab change (addTransitionType "tab"). */}
					<ViewTransition update={{ default: "none", tab: "auto" }}>
						<TabsContent value="announcement">
							<AdminSection title={m.admin_announcement_heading()} description={m.admin_announcement_section_description()}>
								<AnnouncementEditor />
							</AdminSection>
						</TabsContent>

						{settingsTabs.map((descriptor) => (
							<TabsContent key={descriptor.value} value={descriptor.value}>
								<AdminSection title={descriptor.title} description={descriptor.description}>
									{descriptor.isNotifications ? (
										<NotificationSettingsForm
											searchQuery={searchQuery}
											items={descriptor.items}
											onSave={handleSave}
											onResetKeys={handleResetKeys}
											isSaving={isUpdating}
											isResetting={isResetting}
										/>
									) : (
										<SettingsGroupView
											searchQuery={searchQuery}
											items={descriptor.items}
											onSave={handleSave}
											onResetKeys={handleResetKeys}
											isSaving={isUpdating}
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
					</ViewTransition>
				</Tabs>
			)}
		</div>
	);
}
