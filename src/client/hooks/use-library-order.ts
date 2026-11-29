import { useSyncExternalStore } from "react";
import { getLibraryOrder, subscribeLibraryOrder } from "@/utils/library-order-preferences";
import { useCurrentUser } from "./use-current-profile";

/** The active profile's library order, persisted locally; ids alone, never server data. */
export function useLibraryOrder(): { profileId: string | undefined; ids: string[] } {
	const { profile } = useCurrentUser();
	const profileId = profile?.id ?? "none";
	const ids = useSyncExternalStore(
		subscribeLibraryOrder,
		() => getLibraryOrder(profileId),
		() => [],
	);

	return { profileId: profile?.id, ids };
}
