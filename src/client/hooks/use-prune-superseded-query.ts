import { hashKey, type QueryKey, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * Bounds how many of this hook's query-key combinations stay resident:
 * settled filter/sort edits supersede the previous combination, and only the
 * current and immediately previous entries are kept (so one-step
 * backtracking stays instant) instead of every intermediate step surviving
 * until gcTime. Older combinations are dropped as they fall out of the
 * two-entry window; revisiting one refetches it.
 */
export function usePruneSupersededQuery(queryKey: QueryKey): void {
	const queryClient = useQueryClient();
	const historyRef = useRef<Array<{ hash: string; key: QueryKey }>>([]);
	const hash = hashKey(queryKey);

	useEffect(() => {
		const history = historyRef.current;
		const index = history.findIndex((entry) => entry.hash === hash);
		if (index >= 0) {
			// A revisit makes this the most recent entry: without the move it
			// stays at the head and is the first dropped, even though the
			// user just came back to it.
			const [entry] = history.splice(index, 1);
			if (entry) {
				entry.key = queryKey;
				history.push(entry);
			}

			return;
		}
		history.push({ hash, key: queryKey });
		while (history.length > 2) {
			const dropped = history.shift();
			if (dropped) queryClient.removeQueries({ queryKey: dropped.key, exact: true });
		}
	}, [hash, queryClient, queryKey]);
}
