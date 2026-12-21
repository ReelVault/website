import { useEffect, useRef, useState } from "react";

import { useDebounce } from "@/hooks/use-debounce";

interface UseDebouncedSearchParamOptions {
	/**
	 * Write the URL only once the draft settles (the debounced copy), instead of
	 * navigating per keystroke. The settled copy still feeds queries, so the
	 * query timing is unchanged; only the router transaction is saved.
	 */
	debouncedUrlWrite?: boolean;
	delay?: number;
	/** Called with the next param (undefined when blank) when the draft changes. */
	onChange: (next: string | undefined) => void;
	/**
	 * Debounced-write mode only: called when an external URL change (back/
	 * forward, a pasted link, a filter reset) is adopted into the draft, so the
	 * caller can drop state tied to the previous query.
	 */
	onExternalChange?: () => void;
	/** Current URL param value, or "" when absent. The single source of truth. */
	value: string;
}

/**
 * URL-backed search text: the URL owns the settled value, a local draft owns
 * the in-flight keystrokes.
 *
 * Default (immediate): `setInputValue` updates the draft and calls `onChange`
 * immediately (callers navigate with `replace`, resetting any page), so no
 * debounced write-back effect ever runs per keystroke. Only `debouncedValue`
 * — derived from the URL `value` — is debounced and feeds queries. An external
 * URL change (back/forward, a filter clear) is adopted into the draft during
 * render when the draft was still synced to the previous URL, and primes the
 * debounced value so results follow at once. An echo of the caller's own
 * typing never adopts or primes: while the draft is ahead of the previous URL
 * it is left untouched.
 *
 * With `debouncedUrlWrite`: the draft is the debounced source instead, and
 * `onChange` fires once the settled copy differs from the URL. The write is
 * recorded before navigating, so its echo is not mistaken for an external
 * change; a real external change replaces the draft (discarding unsettled
 * typing), primes the debounced copy, stands the write-back down for that
 * commit so it cannot revert the URL, and fires `onExternalChange`.
 */
export function useDebouncedSearchParam({
	debouncedUrlWrite = false,
	delay = 500,
	onChange,
	onExternalChange,
	value,
}: UseDebouncedSearchParamOptions) {
	const [inputValue, setInputValueState] = useState(value);
	const [previousValue, setPreviousValue] = useState(value);
	const [primeKey, setPrimeKey] = useState(0);
	const [writtenValue, setWrittenValue] = useState(value);
	const [externalChangeKey, setExternalChangeKey] = useState(0);
	const lastNotifiedExternalChange = useRef(0);
	const writeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const latest = useRef({ onChange, value });

	if (debouncedUrlWrite) {
		// A URL change that is not this hook's own write is external: adopt it
		// into the draft and prime the debounced copy before the next commit.
		if (value !== previousValue) {
			setPreviousValue(value);
			if (value !== writtenValue) {
				setWrittenValue(value);
				setInputValueState(value);
				setPrimeKey((key) => key + 1);
				setExternalChangeKey((key) => key + 1);
			}
		}
	} else if (value !== previousValue) {
		setPreviousValue(value);
		if (inputValue === previousValue) {
			setInputValueState(value);
			setPrimeKey((key) => key + 1);
		}
	}

	const debouncedValue = useDebounce({ delay, primeKey, value: debouncedUrlWrite ? inputValue : value });

	useEffect(() => {
		latest.current = { onChange, value };
	}, [onChange, value]);

	useEffect(() => {
		if (externalChangeKey === lastNotifiedExternalChange.current) return;

		lastNotifiedExternalChange.current = externalChangeKey;
		if (writeTimer.current !== null) {
			clearTimeout(writeTimer.current);
			writeTimer.current = null;
		}
		onExternalChange?.();
	}, [externalChangeKey, onExternalChange]);

	useEffect(
		() => () => {
			if (writeTimer.current !== null) clearTimeout(writeTimer.current);
		},
		[],
	);

	const setInputValue = (next: string) => {
		setInputValueState(next);
		if (!debouncedUrlWrite) {
			const param = next.trim() !== "" ? next : undefined;
			if (param !== (value || undefined)) {
				onChange(param);
			}

			return;
		}

		if (writeTimer.current !== null) clearTimeout(writeTimer.current);
		writeTimer.current = setTimeout(() => {
			writeTimer.current = null;
			const param = next || undefined;
			const current = latest.current;
			if (param !== (current.value || undefined)) {
				setWrittenValue(param ?? "");
				current.onChange(param);
			}
		}, delay);
	};

	return { debouncedValue, inputValue, setInputValue };
}
