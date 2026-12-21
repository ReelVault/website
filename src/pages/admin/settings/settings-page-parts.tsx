import type { SystemSettingItemView } from "@reelvault/sdk";
import { cn } from "cn";
import { Download, Megaphone, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { type ChangeEvent, lazy, type ReactNode, type RefObject, Suspense, useEffect, useState } from "react";

import type { settingsPlanRows, settingsPlanSummary } from "@/client/hooks/use-admin-maintenance";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { detach } from "@/lib/detach";
import { AdminSearch, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { ConfirmPreviewDialog } from "./components/confirm-preview-dialog";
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

// Tab-only panels load with their tab: a cold settings visit lands on resources and
// must not fetch the announcement editor, the notifications form or the remote-access
// card (and, through them, the full error-message catalog) up front.
const LazyAnnouncementEditor = lazy(async () => {
	const mod = await import("./components/announcement-editor");

	return { default: mod.AnnouncementEditor };
});
const LazyNotificationSettingsForm = lazy(async () => {
	const mod = await import("./components/notification-settings-form");

	return { default: mod.NotificationSettingsForm };
});
const LazyRemoteAccessCard = lazy(async () => {
	const mod = await import("./components/remote-access-card");

	return { default: mod.RemoteAccessCard };
});

// Each generic tab's labels/descriptions live in that tab's settings-i18n slice;
// importing the slice registers it (see settings-i18n-registry). The notifications
// form registers its own slice when its chunk loads.
const SETTINGS_SLICE_LOADERS: Partial<Record<SettingsTabDescriptor["value"], () => Promise<unknown>>> = {
	resources: () => import("./components/settings-i18n-resources"),
	workers: () => import("./components/settings-i18n-workers"),
	streaming: () => import("./components/settings-i18n-streaming"),
	scanning: () => import("./components/settings-i18n-scanning"),
	images: () => import("./components/settings-i18n-images"),
	markers: () => import("./components/settings-i18n-markers"),
	trickplay: () => import("./components/settings-i18n-trickplay"),
	playback_defaults: () => import("./components/settings-i18n-playback-defaults"),
	downloads: () => import("./components/settings-i18n-downloads"),
	network: () => import("./components/settings-i18n-network"),
	system: () => import("./components/settings-i18n-system"),
};

const slicePromises = new Map<string, Promise<unknown>>();
const readySlices = new Set<string>();

async function loadSliceModule(tab: SettingsTabDescriptor["value"], loader: () => Promise<unknown>): Promise<unknown> {
	try {
		const mod = await loader();
		readySlices.add(tab);

		return mod;
	} catch (error) {
		// Do not cache a failed chunk — the next visit to the tab retries the import.
		slicePromises.delete(tab);
		throw error;
	}
}

function loadSettingsSlice(tab: SettingsTabDescriptor["value"]): Promise<unknown> {
	const existing = slicePromises.get(tab);
	if (existing) return existing;

	const loader = SETTINGS_SLICE_LOADERS[tab];
	const promise = loader ? loadSliceModule(tab, loader) : Promise.resolve();
	slicePromises.set(tab, promise);

	return promise;
}

// Intent warmers (wave-6 lazy-dialog-preloads pattern): hovering or focusing a
// tab trigger starts its slice (or lazy panel) fetch so the click itself does
// not wait on the chunk. The same module specifiers as the lazy factories
// below, so the loader dedupes. Network warms its slice only: the remote-access
// card's large closure loads behind its own Suspense on the visit itself.
const preloadAnnouncementEditor = () => import("./components/announcement-editor");
const preloadNotificationSettingsForm = () => import("./components/notification-settings-form");

function warmSettingsTab(value: SettingsTabDescriptor["value"] | "announcement"): Promise<unknown> {
	if (value === "announcement") return preloadAnnouncementEditor();
	if (value === "notifications") return preloadNotificationSettingsForm();

	return loadSettingsSlice(value);
}

function warmSettingsTabOnIntent(value: SettingsTabDescriptor["value"] | "announcement") {
	detach(warmSettingsTab(value));
}

// Pointer traversal of the sticky tab rail crosses every intermediate trigger on
// the way to a lower tab, so hover warms only after a 250 ms dwell on the target
// (cancelled on pointer leave). A fast traversal therefore downloads nothing,
// while a deliberate pause still warms the tab before the click. Focus stays
// immediate: a focus stop is a deliberate landing, and arrow-key tab activation
// loads the slice via the panel effect regardless (the warmer dedupes with it).
const SETTINGS_TAB_DWELL_MS = 250;

let settingsTabDwellTimer: ReturnType<typeof setTimeout> | undefined;

function cancelSettingsTabDwell() {
	if (settingsTabDwellTimer !== undefined) {
		clearTimeout(settingsTabDwellTimer);
		settingsTabDwellTimer = undefined;
	}
}

function warmSettingsTabAfterDwell(value: SettingsTabDescriptor["value"] | "announcement") {
	cancelSettingsTabDwell();
	settingsTabDwellTimer = setTimeout(() => {
		settingsTabDwellTimer = undefined;
		warmSettingsTabOnIntent(value);
	}, SETTINGS_TAB_DWELL_MS);
}

function warmSettingsTabOnFocus(value: SettingsTabDescriptor["value"] | "announcement") {
	cancelSettingsTabDwell();
	warmSettingsTabOnIntent(value);
}

function SettingsTabGroupView({
	tab,
	items,
	onSave,
	onResetKeys,
	isSaving,
	isResetting,
	searchQuery,
}: {
	tab: SettingsTabDescriptor["value"];
	items: SystemSettingItemView[];
	onSave: (updates: Record<string, unknown>) => Promise<unknown>;
	onResetKeys: (keys: string[]) => Promise<unknown>;
	isSaving: boolean;
	isResetting: boolean;
	searchQuery?: string;
}) {
	// Loads this tab's i18n slice (registering its labels/descriptions) before the
	// group view reads any labels. A failed chunk used to leave the loading
	// state spinning forever; now it surfaces an error state whose retry
	// re-runs the import (the promise cache is cleared on failure in
	// loadSettingsSlice, so the retry fetches the chunk afresh).
	const [sliceReady, setSliceReady] = useState(() => readySlices.has(tab));
	const [sliceError, setSliceError] = useState<Error | null>(null);
	useEffect(() => {
		let live = true;
		if (!sliceReady) {
			detach(async () => {
				try {
					await loadSettingsSlice(tab);
					if (live) setSliceReady(true);
				} catch (error) {
					if (live) setSliceError(error instanceof Error ? error : new Error(String(error)));
				}
			});
		}

		return () => {
			live = false;
		};
	}, [tab, sliceReady]);

	const retrySlice = () => {
		setSliceError(null);
		detach(async () => {
			try {
				await loadSettingsSlice(tab);
				setSliceReady(true);
			} catch (error) {
				setSliceError(error instanceof Error ? error : new Error(String(error)));
			}
		});
	};

	if (!sliceReady) {
		if (sliceError) return <AppErrorState error={sliceError} onRetry={retrySlice} />;

		return <AppLoadingState />;
	}

	return (
		<SettingsGroupView
			items={items}
			onSave={onSave}
			onResetKeys={onResetKeys}
			isSaving={isSaving}
			isResetting={isResetting}
			searchQuery={searchQuery}
		/>
	);
}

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
			<input
				ref={importInputRef}
				type="file"
				accept="application/json,.json"
				aria-label={m.admin_settings_import()}
				className="sr-only"
				onChange={onImportFile}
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
	// A pending dwell warm must not fire after the tab list unmounts.
	useEffect(() => cancelSettingsTabDwell, []);

	return (
		<TabsList size="lg" className="max-w-full lg:sticky lg:top-20 lg:w-56 lg:shrink-0 lg:self-start">
			<TabsTrigger
				value="announcement"
				size="comfortable"
				onPointerEnter={() => warmSettingsTabAfterDwell("announcement")}
				onPointerLeave={cancelSettingsTabDwell}
				onFocus={() => warmSettingsTabOnFocus("announcement")}
			>
				<Megaphone className="size-3.5" />
				<span>{m.admin_announcement_tab()}</span>
			</TabsTrigger>
			{descriptors.map((descriptor) => {
				const Icon = descriptor.icon;

				return (
					<TabsTrigger
						key={descriptor.value}
						value={descriptor.value}
						size="comfortable"
						onPointerEnter={() => warmSettingsTabAfterDwell(descriptor.value)}
						onPointerLeave={cancelSettingsTabDwell}
						onFocus={() => warmSettingsTabOnFocus(descriptor.value)}
					>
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
					<Suspense fallback={<AppLoadingState />}>
						<LazyAnnouncementEditor />
					</Suspense>
				</AdminSection>
			</TabsContent>

			{descriptors.map((descriptor) => (
				<TabsContent key={descriptor.value} value={descriptor.value}>
					<AdminSection title={descriptor.title} description={descriptor.description}>
						{descriptor.isNotifications ? (
							<Suspense fallback={<AppLoadingState />}>
								<LazyNotificationSettingsForm
									searchQuery={searchQuery}
									items={descriptor.items}
									onSave={onSave}
									onResetKeys={onResetKeys}
									isSaving={isSaving}
									isResetting={isResetting}
								/>
							</Suspense>
						) : (
							<SettingsTabGroupView
								tab={descriptor.value}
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
							<Suspense fallback={<AppLoadingState />}>
								<LazyRemoteAccessCard />
							</Suspense>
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
