import { useState } from "react";
import { useDebounce } from "@/hooks/use-debounce";

interface UseDebouncedSearchParamOptions {
	delay?: number;
	/** Called with the next param (undefined when blank) when the draft changes. */
	onChange: (next: string | undefined) => void;
	/** Current URL param value, or "" when absent. The single source of truth. */
	value: string;
}

/**
 * URL-backed search text: the URL owns the settled value, a local draft owns
 * the in-flight keystrokes. `setInputValue` updates the draft and calls
 * `onChange` immediately (callers navigate with `replace`, resetting any
 * page), so no debounced write-back effect ever runs per keystroke. Only
 * `debouncedValue` — derived from the URL `value` — is debounced and feeds
 * queries.
 *
 * An external URL change (back/forward, a filter clear) is adopted into the
 * draft during render when the draft was still synced to the previous URL,
 * and primes the debounced value so results follow at once. An echo of the
 * caller's own typing never adopts or primes: while the draft is ahead of
 * the previous URL it is left untouched.
 */
export function useDebouncedSearchParam({ delay = 500, onChange, value }: UseDebouncedSearchParamOptions) {
	const [inputValue, setInputValueState] = useState(value);
	const [previousValue, setPreviousValue] = useState(value);
	const [primeKey, setPrimeKey] = useState(0);

	if (value !== previousValue) {
		setPreviousValue(value);
		if (inputValue === previousValue) {
			setInputValueState(value);
			setPrimeKey(primeKey + 1);
		}
	}

	const debouncedValue = useDebounce({ delay, primeKey, value });

	const setInputValue = (next: string) => {
		setInputValueState(next);
		const param = next.trim() !== "" ? next : undefined;
		if (param !== (value || undefined)) {
			onChange(param);
		}
	};

	return { debouncedValue, inputValue, setInputValue };
}
