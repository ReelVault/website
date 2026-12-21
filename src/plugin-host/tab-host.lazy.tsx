import type { PluginTabHostName } from "@reelvault/sdk/plugin";
import { lazy, Suspense } from "react";

import { usePluginTabs } from "@/client/hooks/use-plugin-ui";

/**
 * Lazy facade over the tab host: the real renderer pulls the schema surface and the tabs primitives. It renders
 * nothing without a contributed tab, so the facade reads the manifest itself and loads the renderer only for a
 * host that has a tab: most installs have none, and for them the chunk is dead weight on every details page.
 */
const LazyPluginTabHost = lazy(async () => {
	const module = await import("./tab-host");

	return { default: module.PluginTabHost };
});

export function PluginTabHost(props: {
	host: PluginTabHostName;
	className?: string;
	contentClassName?: string;
	params?: Record<string, string>;
}) {
	const { tabs } = usePluginTabs(props.host);
	if (tabs.length === 0) return null;

	return (
		<Suspense fallback={null}>
			<LazyPluginTabHost {...props} />
		</Suspense>
	);
}
