import type { ActionDecision, PluginAdminStatus, PluginCatalogEntry } from "@reelvault/sdk";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { RefreshCw, Store, Upload } from "lucide-react";
import { useState } from "react";

import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { usePluginCatalog } from "@/client/hooks/use-plugin-catalog";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { detach } from "@/lib/detach";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { AdminPageHeader, AdminSearch, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

import { PluginCard } from "./components/plugin-card";
import { PluginCatalogCard } from "./components/plugin-catalog-card";
import { pluginCatalogCategoryLabel } from "./components/plugin-catalog-card.utils";
import { usePluginCatalogActions } from "./plugin-catalog-actions";

type CatalogView = "available" | "installed";
type CategoryFilter = "all" | "metadata" | "subtitles" | "automation" | "integrations" | "ui" | "other";
type ConcreteCategory = Exclude<CategoryFilter, "all">;

const CATEGORY_FILTERS: readonly ConcreteCategory[] = ["metadata", "subtitles", "automation", "integrations", "ui", "other"];
const CONCRETE_CATEGORY_SET: ReadonlySet<string> = new Set<string>(CATEGORY_FILTERS);

function isConcreteCategory(value: unknown): value is ConcreteCategory {
	return typeof value === "string" && CONCRETE_CATEGORY_SET.has(value);
}

function catalogStatusRank(status: PluginCatalogEntry["status"]): 0 | 1 | 2 {
	if (status === "update-available") return 0;

	if (status === "available") return 1;

	return 2;
}

function categoriesWithCounts(view: CatalogView, category: CategoryFilter, plugins: PluginAdminStatus[], catalog: PluginCatalogEntry[]) {
	return CATEGORY_FILTERS.map((value) => ({
		value,
		label: pluginCatalogCategoryLabel(value),
		count:
			view === "installed"
				? plugins.filter((plugin) => (catalog.find((entry) => entry.id === plugin.id)?.category ?? "other") === value).length
				: catalog.filter((entry) => entry.category === value).length,
	})).filter((entry) => entry.count > 0 || entry.value === category);
}

function filteredCatalogEntries(
	catalog: PluginCatalogEntry[],
	view: CatalogView,
	category: CategoryFilter,
	query: string,
): PluginCatalogEntry[] {
	let entries = catalog;
	if (view === "available") entries = entries.filter((entry) => entry.status !== "installed");

	if (category !== "all") entries = entries.filter((entry) => entry.category === category);

	if (query.length > 0) {
		entries = entries.filter((entry) => `${entry.name} ${entry.description ?? ""} ${entry.id}`.toLowerCase().includes(query));
	}

	return toSorted(
		entries,
		(left, right) => catalogStatusRank(left.status) - catalogStatusRank(right.status) || left.name.localeCompare(right.name),
	);
}

function filterInstalledPlugins(
	plugins: PluginAdminStatus[],
	catalog: PluginCatalogEntry[],
	category: CategoryFilter,
	query: string,
): PluginAdminStatus[] {
	return plugins.filter((plugin) => {
		if (category !== "all" && (catalog.find((entry) => entry.id === plugin.id)?.category ?? "other") !== category) return false;

		return query.length === 0 || `${plugin.name} ${plugin.description ?? ""} ${plugin.id}`.toLowerCase().includes(query);
	});
}

function manageablePluginIds(plugins: PluginAdminStatus[], selectedIds: Set<string>): string[] {
	return plugins.filter((plugin) => selectedIds.has(plugin.id) && actionAllowed(plugin.actions?.manage)).map((plugin) => plugin.id);
}

interface InstalledPluginStatesProps {
	isLoading: boolean;
	isError: boolean;
	error: Error | null;
	onRetry: () => void;
	pluginCount: number;
	installedCount: number;
	hasActiveFilters: boolean;
	onClearFilters: () => void;
}

function InstalledPluginStates({
	isLoading,
	isError,
	error,
	onRetry,
	pluginCount,
	installedCount,
	hasActiveFilters,
	onClearFilters,
}: InstalledPluginStatesProps) {
	return (
		<>
			{isLoading && <AppLoadingState label={m.admin_plugins_loading()} className="min-h-40" />}
			{isError && <AppErrorState title={m.admin_plugins_failed_to_fetch_list()} error={error} onRetry={onRetry} />}

			{!(isLoading || isError) && pluginCount === 0 && (
				<AppEmptyState title={m.admin_plugins_none_installed()} description={m.admin_plugins_install_hint()} />
			)}

			{!(isLoading || isError) && pluginCount > 0 && installedCount === 0 && (
				<AppEmptyState
					title={hasActiveFilters ? m.admin_plugins_no_matching() : m.admin_plugins_none_installed()}
					description={hasActiveFilters ? m.admin_plugins_catalog_empty_filter() : m.admin_plugins_install_hint()}
					action={
						hasActiveFilters ? (
							<Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
								{m.admin_plugins_clear_filters()}
							</Button>
						) : undefined
					}
				/>
			)}
		</>
	);
}

function InstalledBulkActionBar({
	count,
	isBulkUpdating,
	onEnable,
	onDisable,
	onClear,
}: {
	count: number;
	isBulkUpdating: boolean;
	onEnable: () => void;
	onDisable: () => void;
	onClear: () => void;
}) {
	return (
		<div className="border-border/80 bg-card flex flex-wrap items-center gap-2 rounded-lg border p-3 text-xs">
			<span className="font-medium">{m.admin_plugins_bulk_selected({ count })}</span>
			<Button size="sm" disabled={isBulkUpdating} onClick={onEnable}>
				{m.admin_plugins_bulk_enable()}
			</Button>
			<Button variant="outline" size="sm" disabled={isBulkUpdating} onClick={onDisable}>
				{m.admin_plugins_bulk_disable()}
			</Button>
			<Button variant="ghost" size="sm" onClick={onClear}>
				{m.admin_plugins_bulk_clear()}
			</Button>
		</div>
	);
}

interface InstalledPluginCardsProps {
	plugins: PluginAdminStatus[];
	catalog: PluginCatalogEntry[];
	isBusy: boolean;
	selectedIds: Set<string>;
	onOpenDetails: (entry: PluginCatalogEntry) => void;
	onUninstall: (id: string) => void;
	onEnable: (id: string) => void;
	onDisable: (id: string) => void;
	onReload: (id: string) => void;
	onSetCsp: (id: string, enabled: boolean) => void;
	onSetPinned: (id: string, pinned: boolean) => void;
	onToggleSelect: (id: string) => void;
}

function InstalledPluginCards({
	plugins,
	catalog,
	isBusy,
	selectedIds,
	onOpenDetails,
	onUninstall,
	onEnable,
	onDisable,
	onReload,
	onSetCsp,
	onSetPinned,
	onToggleSelect,
}: InstalledPluginCardsProps) {
	return (
		<div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
			{plugins.map((plugin) => {
				const catalogEntry = catalog.find((entry) => entry.id === plugin.id);

				return (
					<PluginCard
						key={plugin.id}
						plugin={plugin}
						isBusy={isBusy}
						onOpenDetails={catalogEntry ? () => onOpenDetails(catalogEntry) : undefined}
						onUninstall={catalogEntry ? undefined : () => onUninstall(plugin.id)}
						onEnable={onEnable}
						onDisable={onDisable}
						onReload={onReload}
						onSetCsp={onSetCsp}
						onSetPinned={onSetPinned}
						selected={selectedIds.has(plugin.id)}
						onToggleSelect={() => onToggleSelect(plugin.id)}
					/>
				);
			})}
		</div>
	);
}

interface CatalogPluginStatesProps {
	isLoading: boolean;
	isError: boolean;
	error: Error | null;
	onRetry: () => void;
	unavailableRepositories: Array<{ repositoryName: string }>;
	repositoryCount: number;
	entryCount: number;
	hasActiveFilters: boolean;
	onClearFilters: () => void;
}

function CatalogPluginStates({
	isLoading,
	isError,
	error,
	onRetry,
	unavailableRepositories,
	repositoryCount,
	entryCount,
	hasActiveFilters,
	onClearFilters,
}: CatalogPluginStatesProps) {
	let emptyDescription: string | undefined;
	if (hasActiveFilters) emptyDescription = m.admin_plugins_catalog_empty_filter();
	else if (repositoryCount === 0) emptyDescription = m.admin_plugins_catalog_empty_add_repository();

	return (
		<>
			{isLoading && <AppLoadingState label={m.admin_plugins_loading()} className="min-h-40" />}
			{!isLoading && unavailableRepositories.length > 0 && (
				<div role="alert" className="border-warning/30 bg-warning/10 text-warning rounded-lg border p-3 text-xs">
					{m.admin_plugins_repositories_unavailable({
						names: unavailableRepositories.map((repository) => repository.repositoryName).join(", "),
					})}
				</div>
			)}
			{isError && <AppErrorState title={m.admin_plugins_catalog_failed_to_fetch()} error={error} onRetry={onRetry} />}

			{!(isLoading || isError) && entryCount === 0 && (
				<AppEmptyState
					title={hasActiveFilters ? m.admin_plugins_no_matching() : m.admin_plugins_catalog_empty()}
					description={emptyDescription}
					action={
						hasActiveFilters ? (
							<Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
								{m.admin_plugins_clear_filters()}
							</Button>
						) : undefined
					}
				/>
			)}
		</>
	);
}

function CatalogPluginCards({
	entries,
	isBusy,
	installFor,
	onOpenDetails,
}: {
	entries: PluginCatalogEntry[];
	isBusy: boolean;
	installFor: (id: string) => ActionDecision;
	onOpenDetails: (entry: PluginCatalogEntry) => void;
}) {
	return (
		<div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
			{entries.map((entry) => (
				<PluginCatalogCard
					key={`${entry.repositoryId}:${entry.id}`}
					entry={entry}
					isBusy={isBusy}
					install={installFor(entry.id)}
					onOpenDetails={onOpenDetails}
				/>
			))}
		</div>
	);
}

function isPluginBusy(
	isInstalling: boolean,
	isInstallingArchive: boolean,
	isUninstalling: boolean,
	isReloadingAll: boolean,
	isEnabling: boolean,
	isDisabling: boolean,
	isReloading: boolean,
): boolean {
	return isInstalling || isInstallingArchive || isUninstalling || isReloadingAll || isEnabling || isDisabling || isReloading;
}

export default function AdminPluginsPage() {
	const search = useSearch({ from: "/admin/plugins/" });
	const navigate = useNavigate({ from: "/admin/plugins/" });
	const view: CatalogView = search.view === "available" ? "available" : "installed";
	const category: CategoryFilter = isConcreteCategory(search.category) ? search.category : "all";

	const {
		plugins,
		pluginsQuery,
		reloadAll,
		enablePlugin,
		disablePlugin,
		reloadPlugin,
		setPluginCsp,
		setPluginsEnabled,
		isBulkUpdating,
		setPluginPinned,
		isReloadingAll,
		isEnabling,
		isDisabling,
		isReloading,
	} = useAdminPlugins();
	// Installed plugins picked for one bulk enable or disable.
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const toggleSelected = (pluginId: string) => {
		setSelectedIds((previous) => {
			const next = new Set(previous);
			if (next.has(pluginId)) next.delete(pluginId);
			else next.add(pluginId);
			return next;
		});
	};
	const applyToSelected = (enabled: boolean, pluginIds: string[]) => {
		setSelectedIds(new Set());
		detach(setPluginsEnabled({ pluginIds, enabled }));
	};

	const {
		catalog,
		catalogQuery,
		unavailableRepositories,
		repositories,
		isInstallingArchive,
		uninstallPlugin,
		isInstalling,
		isUninstalling,
	} = usePluginCatalog();
	const catalogActions = usePluginCatalogActions(plugins);

	const [searchQuery, setSearchQuery] = useState("");

	const isBusy = isPluginBusy(isInstalling, isInstallingArchive, isUninstalling, isReloadingAll, isEnabling, isDisabling, isReloading);

	const availableCount = catalog.filter((entry) => entry.status !== "installed").length;
	// The choices count what the current view lists: installed plugins in that view, catalog entries otherwise.
	const categoryChoices = categoriesWithCounts(view, category, plugins, catalog);

	const query = searchQuery.trim().toLowerCase();
	const filteredCatalog = filteredCatalogEntries(catalog, view, category, query);

	// Search and category narrow the installed list too (category comes from the catalog entry).
	const installedPlugins = filterInstalledPlugins(plugins, catalog, category, query);
	// A bulk action only touches visible plugins the server lets this viewer manage.
	// Changing the search, category or view clears the picks (see the handlers
	// below), so a bulk action never touches a plugin the current filter hides.
	const manageableSelectedIds = manageablePluginIds(installedPlugins, selectedIds);

	const setView = (next: CatalogView) => {
		setSelectedIds(new Set());
		detach(navigate({ search: (previous: Record<string, unknown>) => ({ ...previous, view: next === "installed" ? undefined : next }) }));
	};
	const setCategory = (next: CategoryFilter) => {
		setSelectedIds(new Set());
		detach(navigate({ search: (previous: Record<string, unknown>) => ({ ...previous, category: next === "all" ? undefined : next }) }));
	};
	const handleSearchChange = (value: string) => {
		setSelectedIds(new Set());
		setSearchQuery(value);
	};

	const clearFilters = () => {
		setSelectedIds(new Set());
		setSearchQuery("");
		if (category !== "all") {
			detach(navigate({ search: (previous: Record<string, unknown>) => ({ ...previous, category: undefined }) }));
		}
	};
	const hasActiveFilters = query.length > 0 || category !== "all";

	// A plugin's details are a page of their own; the list keeps its filters in the address.
	const openCatalogDetails = (entry: PluginCatalogEntry) => {
		detach(navigate({ to: "/admin/plugins/catalog/$id", params: { id: entry.id } }));
	};

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_plugins_heading()}
				actions={
					catalogActions.canManage ? (
						<>
							<Button variant="outline" size="sm" nativeButton={false} render={<Link to="/admin/plugins/upload" />} disabled={isBusy}>
								<Upload className={cn("size-3.5", { "animate-pulse": isInstallingArchive })} />
								{m.admin_plugins_upload_install()}
							</Button>
							<Button variant="outline" size="sm" nativeButton={false} render={<Link to="/admin/plugins/repositories" />}>
								<Store className="size-3.5" />
								{m.admin_plugins_repositories_manage()}
							</Button>
							<Button variant="outline" size="sm" onClick={() => detach(reloadAll())} disabled={isBusy}>
								<RefreshCw className={cn("size-3.5", { "animate-spin": isReloadingAll })} />
								{m.admin_plugins_reload_all()}
							</Button>
						</>
					) : undefined
				}
			/>

			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<ToggleGroup
					multiple={false}
					value={[view]}
					aria-label={m.admin_plugins_view_label()}
					onValueChange={(value) => {
						const selected = value[0];
						if (selected === "available" || selected === "installed") setView(selected);
					}}
					variant="outline"
					size="sm"
					className="justify-start"
				>
					<ToggleGroupItem value="available">
						<span>{m.admin_plugins_view_available()}</span>
						<span className="bg-muted py-0.2 text-muted-foreground rounded-full px-1.5 font-mono text-xs">{availableCount}</span>
					</ToggleGroupItem>
					<ToggleGroupItem value="installed">
						<span>{m.admin_plugins_view_installed()}</span>
						<span className="bg-muted py-0.2 text-muted-foreground rounded-full px-1.5 font-mono text-xs">{plugins.length}</span>
					</ToggleGroupItem>
				</ToggleGroup>

				<AdminSearch
					value={searchQuery}
					onChange={handleSearchChange}
					placeholder={m.admin_plugins_catalog_search_placeholder()}
					className="w-full sm:max-w-xs"
				/>
			</div>

			<ToggleGroup
				multiple={false}
				value={[category]}
				aria-label={m.admin_worker_category_filter()}
				onValueChange={(value) => {
					const selected = value[0];
					if (selected === "all" || isConcreteCategory(selected)) setCategory(selected);
				}}
				variant="outline"
				size="sm"
				className="flex-wrap justify-start"
			>
				<ToggleGroupItem value="all">{m.common_all()}</ToggleGroupItem>
				{categoryChoices.map((entry) => (
					<ToggleGroupItem key={entry.value} value={entry.value}>
						<span>{entry.label}</span>
						<span className="bg-muted py-0.2 text-muted-foreground rounded-full px-1.5 font-mono text-xs">{entry.count}</span>
					</ToggleGroupItem>
				))}
			</ToggleGroup>

			{view === "installed" ? (
				<AdminSection title={m.admin_plugins_installed_section()}>
					<InstalledPluginStates
						isLoading={pluginsQuery.isLoading}
						isError={pluginsQuery.isError && pluginsQuery.data === undefined}
						error={pluginsQuery.error}
						onRetry={() => detach(pluginsQuery.refetch())}
						pluginCount={plugins.length}
						installedCount={installedPlugins.length}
						hasActiveFilters={hasActiveFilters}
						onClearFilters={clearFilters}
					/>

					{!pluginsQuery.isLoading && installedPlugins.length > 0 && (
						<>
							{manageableSelectedIds.length > 0 && (
								<InstalledBulkActionBar
									count={manageableSelectedIds.length}
									isBulkUpdating={isBulkUpdating}
									onEnable={() => applyToSelected(true, manageableSelectedIds)}
									onDisable={() => applyToSelected(false, manageableSelectedIds)}
									onClear={() => setSelectedIds(new Set())}
								/>
							)}
							<InstalledPluginCards
								plugins={installedPlugins}
								catalog={catalog}
								isBusy={isBusy}
								selectedIds={selectedIds}
								onOpenDetails={openCatalogDetails}
								onUninstall={(id) => detach(uninstallPlugin(id))}
								onEnable={(id) => detach(enablePlugin(id))}
								onDisable={(id) => detach(disablePlugin(id))}
								onReload={(id) => detach(reloadPlugin(id))}
								onSetCsp={(id, enabled) => detach(setPluginCsp({ pluginId: id, enabled }))}
								onSetPinned={(id, pinned) => detach(setPluginPinned({ pluginId: id, pinned }))}
								onToggleSelect={toggleSelected}
							/>
						</>
					)}
				</AdminSection>
			) : (
				<AdminSection title={m.admin_plugins_catalog_section()}>
					<CatalogPluginStates
						isLoading={catalogQuery.isLoading}
						isError={catalogQuery.isError && catalogQuery.data === undefined}
						error={catalogQuery.error}
						onRetry={() => detach(catalogQuery.refetch())}
						unavailableRepositories={unavailableRepositories}
						repositoryCount={repositories.length}
						entryCount={filteredCatalog.length}
						hasActiveFilters={hasActiveFilters}
						onClearFilters={clearFilters}
					/>

					{!catalogQuery.isLoading && filteredCatalog.length > 0 && (
						<CatalogPluginCards
							entries={filteredCatalog}
							isBusy={isBusy}
							installFor={catalogActions.install}
							onOpenDetails={openCatalogDetails}
						/>
					)}
				</AdminSection>
			)}
		</div>
	);
}
