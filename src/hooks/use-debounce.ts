import { useEffect, useState } from "react";

/**
 * React hook that debounces value updates to prevent excessive API calls or
 * re-renders. The returned value settles once `delay` has passed since the
 * last change (or the component unmounted).
 *
 * @param value - The value to debounce
 * @param delay - Debounce delay in milliseconds (default: 500)
 * @param primeKey - Opt-in priming key (default: disabled). When it changes,
 *   the returned value adopts the current `value` immediately in the same
 *   render instead of waiting out the delay — for values reseeded from
 *   outside typing (a preset, a route change), where the pre-change value is
 *   simply stale. The key must be a stable primitive that only changes on a
 *   priming event; a fresh object per render would prime every render.
 * @returns The debounced value that updates after the specified delay
 *
 * @example
 * ```tsx
 * const [searchTerm, setSearchTerm] = useState('');
 * const debouncedSearchTerm = useDebounce({ value: searchTerm, delay: 300 });
 * ```
 */
export function useDebounce<T>({ delay = 500, primeKey, value }: { delay?: number; primeKey?: unknown; value: T }): T {
	const [debouncedValue, setDebouncedValue] = useState<T>(value);
	const [previousPrimeKey, setPreviousPrimeKey] = useState(primeKey);

	// Priming is a render-phase adjustment: when the key changes, this
	// re-render adopts the current value before anything commits, so no
	// frame ever renders with the stale debounced value.
	if (primeKey !== previousPrimeKey) {
		setPreviousPrimeKey(primeKey);
		setDebouncedValue(value);
	}

	useEffect(() => {
		const timeout = setTimeout(() => setDebouncedValue(value), delay);

		return () => clearTimeout(timeout);
	}, [delay, value]);

	return debouncedValue;
}
