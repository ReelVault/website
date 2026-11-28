import type { PluginCatalogEntry } from "@reelvault/sdk";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { usePluginCatalog } from "@/client/hooks/use-plugin-catalog";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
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

	if (catalogQuery.isPending) return <AppLoadingState />;
	if (catalogQuery.isError) return <AppErrorState error={catalogQuery.error} onRetry={() => detach(catalogQuery.refetch())} />;

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
			<Link
				to="/admin/plugins"
				className="text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-2 text-sm transition-colors"
			>
				<ArrowLeft className="size-4" aria-hidden="true" />
				{m.common_back()}
			</Link>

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
