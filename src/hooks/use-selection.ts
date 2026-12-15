import { useEffect, useRef, useState } from "react";

interface UseSelectionOptions<T> {
	/** Identity of a selectable item; selection is keyed by it, in pick order. */
	getKey: (item: T) => string;
	/**
	 * Serialized result-set identity (filters/search/sort — never the page):
	 * when it changes, the selection is dropped, like the pages always did on
	 * an external change of those params. Omit for selections that only clear
	 * through `clearSelection` (search typing, external query changes).
	 */
	viewKey?: string;
	/** Runs wherever `clearSelection` does, and when `viewKey` clears the selection. */
	onClear?: () => void;
}

/**
 * Checkbox selection over server-paged admin lists: keyed by `getKey`, in pick
 * order, spanning pages until cleared. `toggleAllOnPage` takes the current
 * page's items explicitly (they only exist after the query resolves), adding
 * the ones not yet picked — or dropping the whole page when every one is
 * already picked — and never touches picks from other pages.
 *
 * For plain id lists `T` is the id string itself; pages that need the picked
 * rows afterwards pass the row type and read `selectedItems`.
 */
export function useSelection<T>({ getKey, onClear, viewKey }: UseSelectionOptions<T>) {
	const [selection, setSelection] = useState<ReadonlyMap<string, T>>(() => new Map());
	const selectedKeys: ReadonlySet<string> = new Set(selection.keys());
	const selectedItems = [...selection.values()];

	const previousViewKey = useRef(viewKey);
	useEffect(() => {
		if (viewKey === undefined || previousViewKey.current === viewKey) return;

		previousViewKey.current = viewKey;
		setSelection(new Map());
		onClear?.();
	}, [onClear, viewKey]);

	const toggleKey = (key: string, item: T) => {
		setSelection((current) => {
			const next = new Map(current);
			if (next.has(key)) next.delete(key);
			else next.set(key, item);

			return next;
		});
	};

	const toggle = (item: T) => toggleKey(getKey(item), item);

	const deselectKey = (key: string) => {
		setSelection((current) => {
			if (!current.has(key)) return current;

			const next = new Map(current);
			next.delete(key);

			return next;
		});
	};

	/** Selects every item on the page, or clears them when they are all selected already. */
	const toggleAllOnPage = (pageItems: readonly T[]) => {
		setSelection((current) => {
			const allSelected = pageItems.length > 0 && pageItems.every((item) => current.has(getKey(item)));
			const next = new Map(current);
			for (const item of pageItems) {
				const key = getKey(item);
				if (allSelected) next.delete(key);
				else if (!next.has(key)) next.set(key, item);
			}

			return next;
		});
	};

	/** Drops every pick, running `onClear` (e.g. closing a panel bound to the selection). */
	const clearSelection = () => {
		setSelection(new Map());
		onClear?.();
	};

	/** Drops every pick without running `onClear` — after an action consumed the selection. */
	const resetSelection = () => setSelection(new Map());

	return {
		clearSelection,
		deselectKey,
		resetSelection,
		selectedItems,
		selectedKeys,
		toggle,
		toggleAllOnPage,
		toggleKey,
	};
}
