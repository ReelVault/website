import { afterEach, describe, expect, test } from "bun:test";

import { act, cleanup, renderHook } from "@testing-library/react";

import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();

afterEach(() => cleanup());
registerDomSuite();

const DELAY_MS = 30;
const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});
const settle = async () => {
	await act(async () => {
		await sleep(DELAY_MS + 40);
	});
};

function setup(initialValue: string) {
	const changes: Array<string | undefined> = [];
	const onChange = (next: string | undefined) => {
		changes.push(next);
	};
	const hook = renderHook(({ value }: { value: string }) => useDebouncedSearchParam({ delay: DELAY_MS, onChange, value }), {
		initialProps: { value: initialValue },
	});

	return { changes, ...hook };
}

describe("useDebouncedSearchParam", () => {
	test("typing updates the draft and calls onChange at once, but only the debounced URL value settles", async () => {
		const { changes, rerender, result } = setup("");

		act(() => {
			result.current.setInputValue("typed");
		});

		expect(result.current.inputValue).toBe("typed");
		expect(changes).toEqual(["typed"]);
		// The URL has not echoed yet, so the query-facing value is untouched.
		expect(result.current.debouncedValue).toBe("");

		// The caller navigates with the new param: the echo must not prime.
		rerender({ value: "typed" });
		expect(result.current.inputValue).toBe("typed");
		expect(result.current.debouncedValue).toBe("");

		await settle();
		expect(result.current.debouncedValue).toBe("typed");
		expect(changes).toEqual(["typed"]);
	});

	test("an intermediate echo never overwrites a draft typed ahead of the URL", async () => {
		const { changes, rerender, result } = setup("");

		act(() => {
			result.current.setInputValue("abc");
		});
		rerender({ value: "a" });

		expect(result.current.inputValue).toBe("abc");
		expect(result.current.debouncedValue).toBe("");

		rerender({ value: "abc" });
		expect(result.current.inputValue).toBe("abc");

		await settle();
		expect(result.current.debouncedValue).toBe("abc");
		expect(changes).toEqual(["abc"]);
	});

	test("an external URL change (back/forward) adopts the draft and primes the debounced value at once", () => {
		const { changes, rerender, result } = setup("anna");

		rerender({ value: "external" });

		expect(result.current.inputValue).toBe("external");
		expect(result.current.debouncedValue).toBe("external");
		expect(changes).toEqual([]);
	});

	test("an external clear adopts the empty draft and primes at once", async () => {
		const { changes, rerender, result } = setup("");

		act(() => {
			result.current.setInputValue("typed");
		});
		rerender({ value: "typed" });
		await settle();
		expect(result.current.debouncedValue).toBe("typed");

		rerender({ value: "" });

		expect(result.current.inputValue).toBe("");
		expect(result.current.debouncedValue).toBe("");
		expect(changes).toEqual(["typed"]);
	});

	test("blank drafts navigate to undefined, and re-setting the current param does not navigate", () => {
		const { changes, rerender, result } = setup("anna");

		act(() => {
			result.current.setInputValue("   ");
		});
		expect(result.current.inputValue).toBe("   ");
		expect(changes).toEqual([undefined]);

		rerender({ value: "" });

		act(() => {
			result.current.setInputValue("");
		});
		expect(changes).toEqual([undefined]);
	});
});

function setupDebouncedUrlWrite(initialValue: string) {
	const changes: Array<string | undefined> = [];
	let externalChanges = 0;
	const onChange = (next: string | undefined) => {
		changes.push(next);
	};
	const onExternalChange = () => {
		externalChanges += 1;
	};
	const hook = renderHook(
		({ value }: { value: string }) =>
			useDebouncedSearchParam({ debouncedUrlWrite: true, delay: DELAY_MS, onChange, onExternalChange, value }),
		{
			initialProps: { value: initialValue },
		},
	);

	return { changes, externalChanges: () => externalChanges, ...hook };
}

describe("useDebouncedSearchParam with debouncedUrlWrite", () => {
	test("typing only moves the draft; the settled copy writes the URL exactly once and its echo is not external", async () => {
		const { changes, externalChanges, rerender, result } = setupDebouncedUrlWrite("");

		act(() => {
			result.current.setInputValue("typed");
		});

		expect(result.current.inputValue).toBe("typed");
		expect(result.current.debouncedValue).toBe("");
		expect(changes).toEqual([]);

		await settle();

		expect(result.current.debouncedValue).toBe("typed");
		expect(changes).toEqual(["typed"]);

		// The caller navigates with the written param: the echo must neither
		// re-write nor count as an external change.
		rerender({ value: "typed" });
		await settle();

		expect(changes).toEqual(["typed"]);
		expect(externalChanges()).toBe(0);
	});

	test("a settled blank draft writes undefined, while whitespace is written verbatim", async () => {
		const blank = setupDebouncedUrlWrite("anna");

		act(() => {
			blank.result.current.setInputValue("");
		});
		await settle();
		expect(blank.changes).toEqual([undefined]);
		blank.unmount();

		const spaced = setupDebouncedUrlWrite("anna");

		act(() => {
			spaced.result.current.setInputValue("   ");
		});
		await settle();
		expect(spaced.changes).toEqual(["   "]);
	});

	test("an external URL change replaces the draft, primes at once, fires onExternalChange, and is never written back over", async () => {
		const { changes, externalChanges, rerender, result } = setupDebouncedUrlWrite("anna");

		rerender({ value: "external" });

		expect(result.current.inputValue).toBe("external");
		expect(result.current.debouncedValue).toBe("external");
		expect(externalChanges()).toBe(1);

		await settle();

		expect(changes).toEqual([]);
		expect(externalChanges()).toBe(1);
	});

	test("an external change while typing discards the unsettled draft instead of writing it over the URL", async () => {
		const { changes, externalChanges, rerender, result } = setupDebouncedUrlWrite("");

		act(() => {
			result.current.setInputValue("abc");
		});
		rerender({ value: "ext" });

		expect(result.current.inputValue).toBe("ext");
		expect(result.current.debouncedValue).toBe("ext");
		expect(externalChanges()).toBe(1);

		await settle();

		expect(changes).toEqual([]);
	});
});
