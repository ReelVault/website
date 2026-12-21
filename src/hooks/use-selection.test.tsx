import { afterEach, describe, expect, test } from "bun:test";

import { act, cleanup, renderHook } from "@testing-library/react";

import { useSelection } from "@/hooks/use-selection";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The admin list selection contract shared by the media, people, metadata,
 * subtitles and curation pages: picks span pages, toggle-all adds only the
 * missing rows of the current page (or drops the page when complete), and a
 * result-set change (search/filter/sort — `viewKey`) drops the picks while a
 * page change keeps them.
 */

ensureDom();

afterEach(() => cleanup());
registerDomSuite(() => undefined);

interface Row {
	id: string;
	label: string;
}

const row = (id: string): Row => ({ id, label: id.toUpperCase() });
const byId = (item: Row) => item.id;

describe("useSelection", () => {
	test("toggling adds and removes by key, keeping pick order", () => {
		const { result } = renderHook(() =>
			useSelection<Row>({
				getKey: byId,
			}),
		);

		act(() => result.current.toggle(row("b")));
		act(() => result.current.toggle(row("a")));
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["b", "a"]);
		expect([...result.current.selectedKeys]).toEqual(["b", "a"]);

		act(() => result.current.toggle(row("b")));
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["a"]);
	});

	test("toggleKey stores the payload given for a key picked by id alone", () => {
		const { result } = renderHook(() =>
			useSelection<Row>({
				getKey: byId,
			}),
		);

		act(() => result.current.toggleKey("a", row("a")));
		expect(result.current.selectedItems).toEqual([row("a")]);

		act(() => result.current.toggleKey("a", row("a")));
		expect(result.current.selectedItems).toEqual([]);
	});

	test("toggle-all fills in only the missing rows of the page, then drops the page when complete", () => {
		const { result } = renderHook(() =>
			useSelection<Row>({
				getKey: byId,
			}),
		);
		const page = [row("a"), row("b"), row("c")];
		act(() => result.current.toggle(row("x")));
		act(() => result.current.toggle(row("b")));

		act(() => result.current.toggleAllOnPage(page));
		// Existing picks keep their order; missing page rows append in page order.
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["x", "b", "a", "c"]);

		act(() => result.current.toggleAllOnPage(page));
		// Only the page's rows go; picks from other pages stay.
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["x"]);
	});

	test("toggle-all on an empty page changes nothing", () => {
		const { result } = renderHook(() =>
			useSelection<Row>({
				getKey: byId,
			}),
		);
		act(() => result.current.toggle(row("x")));

		act(() => result.current.toggleAllOnPage([]));
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["x"]);
	});

	test("plain id lists select by the id itself", () => {
		const { result } = renderHook(() =>
			useSelection<string>({
				getKey: (id) => id,
			}),
		);

		act(() => result.current.toggleAllOnPage(["p1", "p2"]));
		expect(result.current.selectedItems).toEqual(["p1", "p2"]);

		act(() => result.current.deselectKey("p1"));
		expect([...result.current.selectedKeys]).toEqual(["p2"]);

		act(() => result.current.deselectKey("missing"));
		expect([...result.current.selectedKeys]).toEqual(["p2"]);
	});

	test("a viewKey change clears the selection and runs onClear; keeping the key keeps the picks", () => {
		let cleared = 0;
		const { result, rerender } = renderHook(
			({ viewKey }: { viewKey: string }) =>
				useSelection<Row>({
					getKey: byId,
					onClear: () => {
						cleared++;
					},
					viewKey,
				}),
			{
				initialProps: { viewKey: "filter:a" },
			},
		);

		act(() => result.current.toggle(row("a")));
		rerender({ viewKey: "filter:a" });
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["a"]);
		expect(cleared).toBe(0);

		rerender({ viewKey: "filter:b" });
		expect(result.current.selectedItems).toEqual([]);
		expect(cleared).toBe(1);

		// A later pick survives rerenders until the key moves again.
		act(() => result.current.toggle(row("b")));
		rerender({ viewKey: "filter:b" });
		expect(result.current.selectedItems.map((item) => item.id)).toEqual(["b"]);
		expect(cleared).toBe(1);
	});

	test("clearSelection runs onClear; resetSelection drops the picks silently", () => {
		let cleared = 0;
		const { result } = renderHook(() =>
			useSelection<Row>({
				getKey: byId,
				onClear: () => {
					cleared++;
				},
			}),
		);

		act(() => result.current.toggle(row("a")));
		act(() => result.current.resetSelection());
		expect(result.current.selectedItems).toEqual([]);
		expect(cleared).toBe(0);

		act(() => result.current.toggle(row("a")));
		act(() => result.current.clearSelection());
		expect(result.current.selectedItems).toEqual([]);
		expect(cleared).toBe(1);
	});
});
