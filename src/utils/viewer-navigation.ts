import type { BootstrapResponse } from "@reelvault/sdk";

type Navigation = BootstrapResponse["navigation"];
export type NavigationSurface = "admin" | "user";

/**
 * The server sends stable route ids, not URLs. The shell decides whether an
 * entry is offered by checking the session's surface list and its hidden list;
 * entries with no mapped id (pages the server contract does not describe yet)
 * stay visible rather than being guessed from a role.
 */
export function isNavigationEntryVisible(navigation: Navigation | null, surface: NavigationSurface, routeId?: string): boolean {
	if (!(routeId && navigation)) return true;

	return navigation[surface].includes(routeId) && !navigation.hidden.includes(routeId);
}
