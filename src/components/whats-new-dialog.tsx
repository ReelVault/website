import { lazy, Suspense, useEffect, useState } from "react";
import { useViewer } from "@/client/hooks/use-viewer";
import { APP_VERSION, markWhatsNewReleaseSeen, readSeenWhatsNewRelease, shouldShowWhatsNew, whatsNewReleaseKey } from "@/utils/whats-new";

// The release dialog is rare (only after an app or server upgrade), so the
// shadcn dialog stack must not load on every page just to evaluate its gate.
const LazyWhatsNewRelease = lazy(async () => {
	const mod = await import("@/components/whats-new-dialog-content");

	return { default: mod.WhatsNewRelease };
});

/** The version arrives from the viewer provider, so the first-visit write is driven by an effect outside the component. */
function useRecordFirstRelease(releaseKey: string | null, seen: string | null): void {
	useEffect(() => {
		if (releaseKey !== null && seen === null) markWhatsNewReleaseSeen(releaseKey);
	}, [releaseKey, seen]);
}

/** Bootstrap supplies the server version; package.json supplies the web build version. */
export function WhatsNewDialog() {
	const { viewer } = useViewer();
	const serverVersion = viewer?.server.version;
	const releaseKey = serverVersion ? whatsNewReleaseKey(APP_VERSION, serverVersion) : null;
	const [seen, setSeen] = useState(readSeenWhatsNewRelease);

	// A first visit is not an update; record that release so the next one can be announced.
	useRecordFirstRelease(releaseKey, seen);

	const dismiss = () => {
		if (releaseKey === null) return;

		markWhatsNewReleaseSeen(releaseKey);
		setSeen(releaseKey);
	};

	if (releaseKey === null || !shouldShowWhatsNew(releaseKey, seen)) return null;

	return (
		<Suspense fallback={null}>
			<LazyWhatsNewRelease onDismiss={dismiss} />
		</Suspense>
	);
}
