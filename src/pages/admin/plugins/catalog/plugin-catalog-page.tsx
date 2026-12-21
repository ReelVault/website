import type { PluginCatalogEntry } from "@reelvault/sdk";
import { useNavigate, useParams } from "@tanstack/react-router";

import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { usePluginCatalog } from "@/client/hooks/use-plugin-catalog";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { PluginCatalogDetail } from "../components/plugin-catalog-detail";
import { usePluginCatalogActions } from "../plugin-catalog-actions";

export default function PluginCatalogPage() {
	const { id } = useParams({ from: "/admin/plugins/catalog/$id" });
	const navigate = useNavigate();
	const { catalog, catalogQuery, installPlugin, uninstallPlugin, isInstalling, isInstallingArchive, isUninstalling } = usePluginCatalog();
	const { plugins } = useAdminPlugins();
	const catalogActions = usePluginCatalogActions(plugins);
	const entry = catalog.find((item) => item.id === id);
	const isBusy = isInstalling || isInstallingArchive || isUninstalling;

	usePageTitle(entry?.name ?? (catalogQuery.isSuccess ? m.plugins_plugin_not_found_heading() : m.common_loading_catalog()));

	// Install and uninstall return to the plugin list, which shows the new state.
	const goToPlugins = () => detach(navigate({ to: "/admin/plugins" }));

	const handleInstall = (target: PluginCatalogEntry, version?: string) => {
		detach(
			(async () => {
				await installPlugin({ repositoryId: target.repositoryId, pluginId: target.id, ...(version ? { version } : {}) });
				goToPlugins();
			})(),
		);
	};

	const handleUninstall = (pluginId: string) => {
		detach(
			(async () => {
				await uninstallPlugin(pluginId);
				goToPlugins();
			})(),
		);
	};

	if (catalogQuery.isPending) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/plugins" label={m.common_back()} />
				<AdminSection>
					<div aria-hidden="true" className="flex flex-col gap-3">
						<Skeleton className="h-4 w-40" />
						<Skeleton className="h-9 w-full max-w-md" />
						<Skeleton className="h-9 w-full" />
					</div>
					<AppLoadingState className="min-h-24" />
				</AdminSection>
			</div>
		);
	}
	if (catalogQuery.isError && catalogQuery.data === undefined)
		return <AppErrorState error={catalogQuery.error} onRetry={() => detach(catalogQuery.refetch())} />;

	return (
		<div className="flex flex-col gap-6">
			<AdminBackLink to="/admin/plugins" label={m.common_back()} />

			{entry ? (
				<PluginCatalogDetail
					entry={entry}
					isBusy={isBusy}
					install={catalogActions.install(entry.id)}
					uninstall={catalogActions.uninstall(entry.id)}
					onInstall={handleInstall}
					onUninstall={handleUninstall}
				/>
			) : (
				<AppEmptyState title={m.plugins_plugin_not_found_heading()} />
			)}
		</div>
	);
}
