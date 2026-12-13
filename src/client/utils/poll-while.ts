import type { Query } from "@tanstack/react-query";

interface PollWhileOptions<TData> {
	/** Gate outside the data shape (e.g. an autoRefresh flag). */
	enabled?: boolean | undefined;
	/** Polling continues only while this holds over the latest data. */
	isActive: (data: TData | undefined) => boolean;
	/** Interval while active. */
	activeMs: number;
	/** Interval once inactive; `false` (default) stops polling entirely. */
	idleMs?: number | false | undefined;
	/**
	 * Stop after this many consecutive failures. A status endpoint that keeps
	 * returning 404/500 must not be hammered forever; the next user action or
	 * realtime event can restart the query.
	 */
	stopAfterFailures?: number | undefined;
	/**
	 * Interval after a failed fetch cycle. With the global single retry a
	 * retryable failure settles at `fetchFailureCount` 2 (never reaching a
	 * stop threshold of 3), so opted-in sites back off here instead of
	 * polling at full cadence through an outage. A later success resets the
	 * count and restores the active cadence.
	 */
	failureMs?: number | undefined;
}

/**
 * Builds a `refetchInterval` for status-driven polling: fast while `isActive`
 * holds over the latest data, backing off (or stopping) otherwise. Replaces
 * the hand-rolled closures every admin/download poll used to copy-paste.
 */
export function pollWhile<TData>(options: PollWhileOptions<TData>) {
	return (query: Query<TData>): number | false => {
		if (options.enabled === false) return false;

		if (options.stopAfterFailures !== undefined && query.state.fetchFailureCount >= options.stopAfterFailures) return false;

		if (options.failureMs !== undefined && query.state.fetchFailureCount >= 2) return options.failureMs;

		return options.isActive(query.state.data) ? options.activeMs : (options.idleMs ?? false);
	};
}
