/**
 * ES2023 array/Object additions are not available in every WebView we support.
 * These helpers use the native method when the runtime has one and otherwise
 * reproduce it locally. Nothing is added to a built-in prototype.
 */

export function toSorted<T>(values: readonly T[], compareFn?: (a: T, b: T) => number): T[] {
	if (typeof values.toSorted === "function") return values.toSorted(compareFn);

	// Only a fresh copy is mutated; no caller can observe the in-place sort.
	const copy = [...values];
	const sortCopy = copy.sort.bind(copy);
	sortCopy(compareFn);

	return copy;
}

export function toReversed<T>(values: readonly T[]): T[] {
	if (typeof values.toReversed === "function") return values.toReversed();

	const copy = [...values];
	const reverseCopy = copy.reverse.bind(copy);
	reverseCopy();

	return copy;
}

export function findLast<T>(values: readonly T[], predicate: (value: T, index: number, array: readonly T[]) => unknown): T | undefined {
	if (typeof values.findLast === "function") return values.findLast((value, index, array) => predicate(value, index, array));

	// Walk backwards like the native method, including `undefined` elements.
	const entries = [...values.entries()];
	for (let index = entries.length - 1; index >= 0; index--) {
		const entry = entries[index];
		if (entry !== undefined && predicate(entry[1], entry[0], values)) return entry[1];
	}

	return undefined;
}

export function hasOwn(value: object, key: PropertyKey): boolean {
	if (typeof Object.hasOwn === "function") return Object.hasOwn(value, key);

	return Object.getOwnPropertyDescriptor(value, key) !== undefined;
}

/**
 * Installs the ES2023 `URL.canParse` on runtimes that ship without it
 * (older WebViews/Safari at the declared minimums). Uses the URL constructor
 * internally, so a malformed URL always returns false instead of throwing.
 */
export function ensureUrlCanParse(): void {
	if (typeof URL.canParse === "function") return;
	Object.defineProperty(URL, "canParse", {
		configurable: true,
		writable: true,
		value(url: string | URL, base?: string | URL): boolean {
			try {
				const parsed = new URL(url, base);

				return parsed.href !== "";
			} catch {
				return false;
			}
		},
	});
}
