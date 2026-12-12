const FALLBACK_DELAY_MS = 1200;

/**
 * Runs `task` when the browser is idle (or after a short delay where idle callbacks do not exist), so work that
 * is not needed for the first paint never competes with it. Returns a function that cancels the pending run.
 */
export function whenIdle(task: () => void, timeoutMs = 2000): () => void {
	if (typeof requestIdleCallback === "function") {
		const handle = requestIdleCallback(task, { timeout: timeoutMs });

		return () => cancelIdleCallback(handle);
	}

	const timer = setTimeout(task, FALLBACK_DELAY_MS);

	return () => clearTimeout(timer);
}
