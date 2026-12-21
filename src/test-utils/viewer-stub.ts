import type { QueryClient } from "@tanstack/react-query";

import { reelvault } from "@/client/client";
import { DISABLED_CAPABILITIES, type Viewer } from "@/client/hooks/use-viewer";
import { authKeys, viewerKeys } from "@/client/utils/query-keys";

import { PREFERENCES } from "./viewer-fixture";

const originals = {
	server: reelvault.server.get.bind(reelvault.server),
	setup: reelvault.setup.get.bind(reelvault.setup),
	announcement: reelvault.announcement.get.bind(reelvault.announcement),
	me: reelvault.me.get.bind(reelvault.me),
	permissions: reelvault.me.getPermissions.bind(reelvault.me),
	navigation: reelvault.me.getNavigation.bind(reelvault.me),
	preferences: reelvault.profiles.getPreferences.bind(reelvault.profiles),
};

/** Makes every resource read the viewer is composed from answer with the parts of `viewer`. */
export function stubViewer(viewer: Viewer): void {
	const session = viewer.session;

	reelvault.server.get = () => Promise.resolve(viewer.server);
	reelvault.setup.get = () => Promise.resolve(viewer.setup);
	reelvault.announcement.get = () => Promise.resolve(viewer.announcement ?? null);
	reelvault.me.get = () => Promise.resolve({ session: null, user: session?.user ?? null, profile: session?.profile ?? null });
	reelvault.me.getPermissions = () =>
		Promise.resolve({
			permissions: session?.permissions ?? [],
			capabilities: session?.capabilities ?? DISABLED_CAPABILITIES,
			profileSelectionRequired: session?.profileSelectionRequired ?? false,
		});
	reelvault.me.getNavigation = () => Promise.resolve(viewer.navigation);
	reelvault.profiles.getPreferences = () => Promise.resolve(PREFERENCES);
}

/**
 * Seeds the viewer slices into a test cache the way the viewer loader
 * leaves them. There is no composite viewer entry to seed: every fact lives in
 * its own slice, so tests populate exactly the entries `useViewer` reads.
 */
export function seedViewerSlices(queryClient: QueryClient, viewer: Viewer): void {
	const session = viewer.session;

	queryClient.setQueryData(viewerKeys.server(), viewer.server);
	queryClient.setQueryData(viewerKeys.setup(), viewer.setup);
	queryClient.setQueryData(viewerKeys.announcement(), viewer.announcement ?? null);
	queryClient.setQueryData(authKeys.me(), { session: null, user: session?.user ?? null, profile: session?.profile ?? null });
	queryClient.setQueryData(viewerKeys.permissions(), {
		permissions: session?.permissions ?? [],
		capabilities: session?.capabilities ?? DISABLED_CAPABILITIES,
		profileSelectionRequired: session?.profileSelectionRequired ?? false,
	});
	queryClient.setQueryData(viewerKeys.navigation(), viewer.navigation);
}

/** Makes the first read of the viewer fail with `error`. */
export function stubViewerFailure(error: Error): void {
	reelvault.server.get = () => Promise.reject(error);
	reelvault.setup.get = () => Promise.reject(error);
	reelvault.me.get = () => Promise.reject(error);
	reelvault.me.getPermissions = () => Promise.reject(error);
	reelvault.me.getNavigation = () => Promise.reject(error);
}

export function restoreViewerStub(): void {
	reelvault.server.get = originals.server;
	reelvault.setup.get = originals.setup;
	reelvault.announcement.get = originals.announcement;
	reelvault.me.get = originals.me;
	reelvault.me.getPermissions = originals.permissions;
	reelvault.me.getNavigation = originals.navigation;
	reelvault.profiles.getPreferences = originals.preferences;
}
