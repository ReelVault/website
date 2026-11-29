import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { discoverApi, type RandomPickParams, randomPickQuery } from "../discover-api";
import { discoveryKeys } from "../utils/query-keys";

/** Unwatched picks are the only palette/Discover action; other filters stay server-owned. */
export type RandomPickRequest = Pick<RandomPickParams, "type" | "libraryId" | "genreId"> & { unwatched: boolean };

/**
 * A new attempt is a new query key, so rerolling refetches the server pick
 * instead of reshuffling cached cards in the browser.
 */
export function useRandomPick(request: RandomPickRequest) {
	const [attempt, setAttempt] = useState(0);
	const query = useQuery({
		queryKey: discoveryKeys.random(request, attempt),
		queryFn: () => discoverApi.random(randomPickQuery(request)),
		staleTime: 0,
		retry: false,
	});

	return { ...query, reroll: () => setAttempt((current) => current + 1) };
}
