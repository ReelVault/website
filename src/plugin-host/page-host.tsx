import { resolvePluginText, usePluginUiManifest } from "@/client/hooks/use-plugin-ui";
import { usePlugins } from "@/client/hooks/use-plugins";
import { AppErrorState } from "@/components/app-states";
import { Spinner } from "@/components/ui/spinner";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { PluginSurface } from "./surface";

interface PluginPageHostProps {
	pluginId: string;
	/** URL path segment declared in the manifest. */
	pagePath: string;
	params?: Record<string, string> | undefined;
}

/** Clears the fixed app navbar; the surface supplies its own content rhythm. */
const SHELL_CLASS = "min-h-screen bg-background pt-16 pb-28 md:pb-16 lg:pt-20";

/** Generic full-page renderer driven entirely by a plugin's ui.json `pages`. */
export function PluginPageHost({ pluginId, pagePath, params }: PluginPageHostProps) {
	const {
		isPluginActive,
		isLoading: pluginsLoading,
		isError: pluginsFailed,
		data: pluginsData,
		error: pluginsError,
		refetch: refetchPlugins,
	} = usePlugins();
	const {
		data: manifest,
		isLoading: manifestLoading,
		isError: manifestFailed,
		error: manifestError,
		refetch: refetchManifest,
	} = usePluginUiManifest();
	const pluginManifest = manifest?.plugins[pluginId];
	const page = pluginManifest?.pages?.find((candidate) => candidate.path === pagePath);
	const pageTitle = page ? resolvePluginText(page.name, pluginManifest?.defaultLocale) : undefined;
	usePageTitle(pageTitle);

	if (pluginsLoading || manifestLoading) {
		return (
			<main id="main-content" tabIndex={-1} className={SHELL_CLASS}>
				<div className="flex min-h-[50vh] items-center justify-center">
					<Spinner size="xl" />
				</div>
			</main>
		);
	}

	if ((pluginsFailed && pluginsData === undefined) || (manifestFailed && manifest === undefined)) {
		return (
			<main id="main-content" tabIndex={-1} className={SHELL_CLASS}>
				<div className="flex min-h-[50vh] items-center justify-center p-4">
					<AppErrorState
						error={pluginsFailed ? pluginsError : manifestError}
						onRetry={() => {
							detach(refetchPlugins());
							detach(refetchManifest());
						}}
					/>
				</div>
			</main>
		);
	}

	if (!(isPluginActive(pluginId) && page)) {
		return (
			<main id="main-content" tabIndex={-1} className={SHELL_CLASS}>
				<div className="flex min-h-[50vh] items-center justify-center">
					<p className="text-muted-foreground">{m.components_plugin_unavailable()}</p>
				</div>
			</main>
		);
	}

	return (
		<main id="main-content" tabIndex={-1} className={SHELL_CLASS}>
			<h1 className="sr-only">{pageTitle}</h1>
			<PluginSurface
				key={`${pluginId}:${page.id}`}
				pluginId={pluginId}
				tag={page.tag}
				schema={page.schema}
				page={page.id}
				params={params}
				className="w-full"
			/>
		</main>
	);
}
