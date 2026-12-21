import { Link, useParams } from "@tanstack/react-router";
import { Sliders } from "lucide-react";
import { useState } from "react";

import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { resolvePluginText, usePluginUiManifest } from "@/client/hooks/use-plugin-ui";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection, AdminTabs } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { getPluginIcon } from "@/plugin-host/icons";
import { PluginSurface } from "@/plugin-host/surface";

export default function PluginAdminPage() {
	const params = useParams({ from: "/admin/plugins/pages/$pluginId" });
	const pluginId = params.pluginId;
	const { plugins, pluginsQuery } = useAdminPlugins();
	const { data: manifest } = usePluginUiManifest();
	const [selectedPage, setSelectedPage] = useState<string>();

	if (pluginsQuery.isLoading) {
		// The loaded title is the plugin name (data-derived); the spinner label stands in until it arrives.
		return (
			<div className="flex flex-col gap-6">
				<AdminPageHeader title={m.admin_plugins_loading_view()} />
				<AppLoadingState label={m.admin_plugins_loading_view()} className="min-h-96" />
			</div>
		);
	}

	if (pluginsQuery.isError && pluginsQuery.data === undefined) {
		return <AppErrorState error={pluginsQuery.error} onRetry={() => detach(pluginsQuery.refetch())} />;
	}

	const plugin = plugins.find((candidate) => candidate.id === pluginId);
	if (!plugin) {
		return <AppErrorState title={m.plugins_plugin_not_found_heading()} description={m.plugins_plugin_not_installed({ pluginId })} />;
	}

	if (plugin.state !== "enabled") {
		return (
			<AppErrorState
				title={m.admin_plugins_disabled_notice()}
				description={m.admin_plugins_disabled_with_name({ name: plugin.name, state: plugin.state })}
			/>
		);
	}

	const header = (
		<AdminPageHeader
			title={plugin.name}
			actions={
				<Button variant="outline" size="sm" nativeButton={false} render={<Link to="/admin/plugins/$id" params={{ id: plugin.id }} />}>
					<Sliders className="size-3.5" />
					{m.admin_plugins_settings_section()}
				</Button>
			}
		/>
	);

	// Admin-facing pages are those flagged adminOnly or advertised in the admin nav.
	const pluginDefaultLocale = manifest?.plugins[pluginId]?.defaultLocale;
	const adminPages = (manifest?.plugins[pluginId]?.pages ?? []).filter((page) => page.adminOnly === true || page.nav === "admin");

	if (adminPages.length === 0) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<AdminSection title={m.admin_plugins_subpage_heading()}>
					<AppEmptyState
						title={m.admin_plugins_no_native_view_heading()}
						description={m.admin_plugins_no_native_view_named({ name: plugin.name })}
					/>
				</AdminSection>
			</div>
		);
	}

	if (adminPages.length === 1) {
		const page = adminPages[0];

		return (
			<div className="flex flex-col gap-6">
				{header}
				{page ? (
					<PluginSurface pluginId={pluginId} tag={page.tag} schema={page.schema} page={page.id} className="min-h-[32rem] w-full" />
				) : null}
			</div>
		);
	}

	const first = adminPages[0];
	const fallbackPage = first ? `${pluginId}:${first.id}` : "";

	return (
		<div className="flex flex-col gap-6">
			{header}
			{first && (
				<AdminTabs
					ariaLabel={resolvePluginText(plugin.name, pluginDefaultLocale)}
					value={selectedPage ?? fallbackPage}
					onValueChange={setSelectedPage}
					items={adminPages.map((page) => ({
						value: `${pluginId}:${page.id}`,
						label: resolvePluginText(page.name, pluginDefaultLocale),
						icon: getPluginIcon(page.icon),
					}))}
				/>
			)}
			{adminPages.map((page) => {
				const value = `${pluginId}:${page.id}`;
				if ((selectedPage ?? fallbackPage) !== value) return null;

				return (
					<PluginSurface
						key={page.id}
						pluginId={pluginId}
						tag={page.tag}
						schema={page.schema}
						page={page.id}
						className="min-h-[32rem] w-full"
					/>
				);
			})}
		</div>
	);
}
