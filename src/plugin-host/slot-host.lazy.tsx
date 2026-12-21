import type { PluginSlotName, PluginUiPlayerContext } from "@reelvault/sdk/plugin";
import { lazy, Suspense } from "react";

import { usePluginSlots } from "@/client/hooks/use-plugin-ui";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Lazy facade over the slot host: the real renderer pulls dropdown-menu and
 * sidebar primitives (the whole @base-ui core), which must stay out of the
 * eager shell. Slots render nothing without plugin contributions, so a null
 * fallback is indistinguishable from the empty state. The facade reads the
 * manifest itself and loads the renderer only for a slot that has a
 * contribution: most installs have none, and for them the chunk is dead weight.
 */
async function loadSlotHost() {
	const module = await import("./slot-host");

	return { default: module.PluginSlotHost };
}

const LazyPluginSlotHost = lazy(() => loadSlotHost());

export function PluginSlotHost(props: {
	name: PluginSlotName;
	variant?: Parameters<typeof LazyPluginSlotHost>[0]["variant"];
	buttonClassName?: string;
	menuItemSize?: "default" | "lg";
	playerContext?: PluginUiPlayerContext;
	params?: Record<string, string>;
	excludePaths?: string[];
}) {
	const { contributions } = usePluginSlots(props.name);
	if (contributions.length === 0) return null;

	return (
		<Suspense fallback={<Skeleton className="h-10 w-full" aria-hidden="true" />}>
			<LazyPluginSlotHost {...props} />
		</Suspense>
	);
}
