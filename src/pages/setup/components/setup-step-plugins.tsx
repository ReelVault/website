import type { PluginCatalogEntry, PluginRuntimeStatus } from "@reelvault/sdk";
import { Download, Puzzle, Settings, Upload } from "lucide-react";
import { useState } from "react";

import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { usePluginCatalog } from "@/client/hooks/use-plugin-catalog";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { SelectableCard } from "@/components/selectable-card";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { AdminInfoPanel } from "@/pages/admin/admin-ui";
import { pluginCatalogCategoryLabel } from "@/pages/admin/plugins/components/plugin-catalog-card.utils";
import { PluginUploadForm } from "@/pages/admin/plugins/components/plugin-upload-form";
import { PluginUploadProgress } from "@/pages/admin/plugins/components/plugin-upload-progress";
import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

import { SetupPluginConfig } from "./setup-plugin-config";

function entryKey(entry: PluginCatalogEntry): string {
	return `${entry.repositoryId}:${entry.id}`;
}

function pluginStateBadge(plugin: PluginRuntimeStatus): { status: "success" | "error" | "idle" | "pending"; label: string } {
	if (plugin.state === "failed" || plugin.errorCode) return { status: "error", label: m.setup_plugin_state_failed() };

	if (plugin.state === "enabled") return { status: "success", label: m.setup_plugin_state_enabled() };

	if (plugin.state === "disabled") return { status: "idle", label: m.setup_plugin_state_disabled() };

	return { status: "pending", label: plugin.state };
}

/** The installed plugins with their state badge, error and inline config panel. */
function InstalledPluginsSection({
	plugins,
	configPluginId,
	onToggleConfig,
}: {
	plugins: PluginRuntimeStatus[];
	configPluginId: string | null;
	onToggleConfig: (pluginId: string) => void;
}) {
	if (plugins.length === 0) return null;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-1">
				<h3 className="text-sm font-semibold">{m.setup_plugins_installed_title()}</h3>
				<p className="text-muted-foreground text-xs">{m.setup_plugins_installed_desc()}</p>
			</div>
			<ul className="flex flex-col gap-2">
				{plugins.map((plugin) => {
					const badge = pluginStateBadge(plugin);

					return (
						<li key={plugin.id} className="border-border bg-muted/20 flex flex-col gap-2 rounded-lg border px-4 py-3">
							<div className="flex items-center justify-between gap-3">
								<div className="flex min-w-0 flex-col">
									<span className="truncate text-sm font-medium">{plugin.name}</span>
									<span className="text-muted-foreground font-mono text-xs">{m.common_version_badge({ version: plugin.version })}</span>
								</div>
								<div className="flex items-center gap-2">
									<StatusBadge status={badge.status} label={badge.label} />
									<Button type="button" variant="outline" size="sm" onClick={() => onToggleConfig(plugin.id)}>
										<Settings className="size-3.5" />
										{m.setup_plugins_configure()}
									</Button>
								</div>
							</div>
							{plugin.errorCode && (
								<p className="bg-destructive/10 text-destructive rounded-md px-2 py-1 font-mono text-xs wrap-break-word">
									{translateCode(plugin.errorCode, m.plugin_load_failed())}
								</p>
							)}
							{configPluginId === plugin.id && <SetupPluginConfig pluginId={plugin.id} />}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

/**
 * First-run step: pick plugins from the catalog (installing enables them
 * server-side) or upload a local archive. Reuses the admin catalog hook and
 * upload form in an inline panel; the step is optional — "Finish" works with
 * zero installs.
 */
export function SetupStepPlugins() {
	const {
		catalog,
		catalogQuery,
		installPlugin,
		installArchive,
		archiveEntries,
		archiveSummary,
		isInstallingArchive,
		clearArchiveEntries,
		isInstalling,
	} = usePluginCatalog();
	const { plugins } = useAdminPlugins();
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const [isUploadOpen, setIsUploadOpen] = useState(false);
	const [configPluginId, setConfigPluginId] = useState<string | null>(null);

	const available = catalog.filter((entry) => entry.status !== "installed");
	const isBusy = isInstalling || isInstallingArchive;
	// The catalog list and its empty state share one guard: loading or a
	// failed first read owns the slot.
	const showCatalog = !(catalogQuery.isLoading || (catalogQuery.isError && catalogQuery.data === undefined));

	const toggleSelection = (entry: PluginCatalogEntry) => {
		const key = entryKey(entry);
		setSelectedIds((current) => {
			const next = new Set(current);
			if (next.has(key)) next.delete(key);
			else next.add(key);

			return next;
		});
	};

	const installSelected = () => {
		const selected = available.filter((entry) => selectedIds.has(entryKey(entry)));
		if (selected.length === 0) return;

		detach(
			(async () => {
				for (const entry of selected) {
					try {
						await installPlugin({ repositoryId: entry.repositoryId, pluginId: entry.id });
					} catch {
						// The hook's onError toast reports the failure; keep installing
						// the remaining selection instead of aborting the whole batch.
					}
				}

				setSelectedIds(new Set());
			})(),
		);
	};

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-1">
				<h2 data-setup-step-heading tabIndex={-1} className="text-lg font-semibold tracking-tight">
					{m.setup_plugins_title()}
				</h2>
				<p className="text-muted-foreground text-sm">{m.setup_plugins_desc()}</p>
			</div>

			<InstalledPluginsSection
				plugins={plugins}
				configPluginId={configPluginId}
				onToggleConfig={(pluginId) => setConfigPluginId((current) => (current === pluginId ? null : pluginId))}
			/>

			{catalogQuery.isLoading && <AppLoadingState label={m.setup_plugins_loading()} className="min-h-32" />}

			{!catalogQuery.isLoading && catalogQuery.isError && catalogQuery.data === undefined && (
				<AppErrorState title={m.setup_plugins_failed_to_load()} error={catalogQuery.error} onRetry={() => detach(catalogQuery.refetch())} />
			)}

			{showCatalog && available.length === 0 && (
				<AppEmptyState title={m.setup_plugins_empty_title()} description={m.setup_plugins_empty_desc()} className="min-h-32" />
			)}

			{showCatalog && available.length > 0 && (
				<>
					<ul className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
						{available.map((entry) => {
							const isSelected = selectedIds.has(entryKey(entry));

							return (
								<li key={entryKey(entry)}>
									<SelectableCard
										selected={isSelected}
										disabled={isBusy}
										onSelect={() => toggleSelection(entry)}
										contentClassName="flex items-start gap-3"
									>
										<span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg">
											{entry.iconUrl ? (
												<img src={entry.iconUrl} alt="" className="size-full object-contain p-1.5" loading="lazy" />
											) : (
												<Puzzle className="size-4" />
											)}
										</span>
										<span className="flex min-w-0 flex-1 flex-col gap-1">
											<span className="flex flex-wrap items-center gap-2">
												<span className="text-sm font-semibold">{entry.name}</span>
												<Badge variant="outline" font="mono">
													{m.common_version_badge({ version: entry.version })}
												</Badge>
												<Badge weight="normal" variant="secondary">
													{pluginCatalogCategoryLabel(entry.category)}
												</Badge>
											</span>
											{entry.description && <span className="text-muted-foreground line-clamp-2 text-xs">{entry.description}</span>}
										</span>
									</SelectableCard>
								</li>
							);
						})}
					</ul>

					<div className="flex flex-wrap items-center gap-3">
						<Button type="button" disabled={isBusy || selectedIds.size === 0} onClick={installSelected}>
							<Download className="size-4" />
							{m.setup_plugins_install_selected()}
						</Button>
						<span className="text-muted-foreground text-xs">{m.setup_plugins_selected_count({ count: selectedIds.size })}</span>
					</div>
				</>
			)}

			<Button type="button" variant="outline" className="self-start" disabled={isBusy} onClick={() => setIsUploadOpen((open) => !open)}>
				<Upload className="size-4" />
				{m.setup_plugins_upload()}
			</Button>

			{isUploadOpen && (
				<AdminInfoPanel title={m.admin_plugins_upload_page_title()} description={m.admin_plugins_upload_dialog_description()} defaultOpen>
					<PluginUploadForm onInstall={(files) => detach(installArchive(files))} isBusy={isBusy} />
				</AdminInfoPanel>
			)}
			<PluginUploadProgress entries={archiveEntries} summary={archiveSummary} onClose={clearArchiveEntries} />
		</div>
	);
}
