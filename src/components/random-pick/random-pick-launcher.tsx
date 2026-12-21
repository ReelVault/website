import { lazy, Suspense, useSyncExternalStore } from "react";

import { closeRandomPick, getRandomPickRequest, subscribeRandomPickRequest } from "@/utils/random-pick-bridge";

const RandomPickDialog = lazy(async () => ({ default: (await import("./random-pick-dialog")).RandomPickDialog }));

/** The dialog code loads only when the palette or the Discover button asks for a pick. */
export function RandomPickLauncher() {
	const request = useSyncExternalStore(subscribeRandomPickRequest, getRandomPickRequest, () => null);

	if (!request) return null;

	return (
		<Suspense fallback={null}>
			<RandomPickDialog request={request} onClose={closeRandomPick} />
		</Suspense>
	);
}
