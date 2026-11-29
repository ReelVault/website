import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";
import { useViewer } from "@/client/hooks/use-viewer";
import { noopCleanup } from "@/lib/detach";
import { getCommandPaletteOpen, subscribeCommandPalette, toggleCommandPalette } from "@/utils/command-palette-store";

const CommandPalette = lazy(async () => ({ default: (await import("./command-palette")).default }));

/** Eager shortcut listener; the palette code and its queries load only when opened. */
export function CommandPaletteLauncher() {
	const { session } = useViewer();
	const open = useSyncExternalStore(subscribeCommandPalette, getCommandPaletteOpen, () => false);

	useEffect(() => {
		if (!session) return noopCleanup;

		const onKeyDown = (event: KeyboardEvent) => {
			if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;

			event.preventDefault();
			toggleCommandPalette();
		};

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [session]);

	if (!(open && session)) return null;

	return (
		<Suspense fallback={null}>
			<CommandPalette open={open} />
		</Suspense>
	);
}
