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
