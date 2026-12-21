import { useLocation } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { noopCleanup } from "@/lib/detach";
import { getCommandPaletteOpen, subscribeCommandPalette, toggleCommandPalette } from "@/utils/command-palette-store";
import { isPublicNoSessionPath } from "@/utils/public-paths";

const CommandPalette = lazy(async () => ({ default: (await import("./command-palette")).default }));

/** Eager shortcut listener; the palette code and its queries load only when opened. */
export function CommandPaletteLauncher() {
	// Boolean selector: re-renders only when crossing a public/no-session boundary.
	const isPublicPath = useLocation({ select: (location) => isPublicNoSessionPath(location.pathname) });
	const { user } = useCurrentUser({ enabled: !isPublicPath });
	const open = useSyncExternalStore(subscribeCommandPalette, getCommandPaletteOpen, () => false);

	useEffect(() => {
		if (!user) return noopCleanup;

		const onKeyDown = (event: KeyboardEvent) => {
			if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;

			event.preventDefault();
			toggleCommandPalette();
		};

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [user]);

	if (!(open && user)) return null;

	return (
		<Suspense fallback={null}>
			<CommandPalette open={open} />
		</Suspense>
	);
}
