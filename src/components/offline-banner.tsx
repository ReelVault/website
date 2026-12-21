import { useSyncExternalStore } from "react";

import { WifiOffIcon } from "@/components/eager-icons";
import { m } from "@/paraglide/messages";

function subscribeOnline(callback: () => void) {
	window.addEventListener("online", callback);
	window.addEventListener("offline", callback);

	return () => {
		window.removeEventListener("online", callback);
		window.removeEventListener("offline", callback);
	};
}

function getSnapshot() {
	return !navigator.onLine;
}

function getServerSnapshot() {
	return false;
}

const subscribeNoop = () => {
	// No-op subscription: the mounted flag never changes after hydration.
	return () => {
		// Unsubscribe — nothing to clean up.
	};
};

function getMountedSnapshot() {
	return true;
}

/**
 * Persistent banner when the browser reports no network access.
 *
 * Owner decision (V-117 30-F-31): keep `navigator.onLine` as a passive hint. It
 * tracks the browser's interface state (not server reachability, and Firefox/
 * Safari report it loosely), while failed API reads already show their own
 * retryable error screens (RequireAuth/AppErrorState).
 */
export function OfflineBanner() {
	const isOffline = useSyncExternalStore(subscribeOnline, getSnapshot, getServerSnapshot);
	// Starts false on the server render and the first client (hydration) render,
	// then flips to true — same sequencing as the previous effect-based flag.
	const isMounted = useSyncExternalStore(subscribeNoop, getMountedSnapshot, getServerSnapshot);

	if (!(isMounted && isOffline)) return null;

	return (
		<div
			role="status"
			className="bg-warning text-warning-foreground fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-(--z-banner) flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold shadow-lg md:bottom-0"
		>
			<WifiOffIcon className="size-4" aria-hidden="true" />
			{m.common_offline_banner()}
		</div>
	);
}
