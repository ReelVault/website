import { afterEach, describe, expect, test } from "bun:test";

import { cleanup, renderHook } from "@testing-library/react";

import { useDebounce } from "@/hooks/use-debounce";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Priming is opt-in: a primeKey change adopts the value now, typing still waits. */

ensureDom();

afterEach(() => cleanup());
registerDomSuite(() => undefined);

describe("useDebounce", () => {
	test("returns the previous value until the delay passes for ordinary changes", () => {
		const { result, rerender } = renderHook(({ value }: { value: string }) => useDebounce({ value, delay: 60_000 }), {
			initialProps: { value: "first" },
		});

		expect(result.current).toBe("first");

		rerender({ value: "second" });

		expect(result.current).toBe("first");
	});

	test("a primeKey change adopts the current value immediately", () => {
		const { result, rerender } = renderHook(
			({ primeKey, value }: { primeKey: number; value: string }) => useDebounce({ value, delay: 60_000, primeKey }),
			{ initialProps: { primeKey: 0, value: "first" } },
		);

		rerender({ primeKey: 0, value: "typed" });
		expect(result.current).toBe("first");

		rerender({ primeKey: 1, value: "reseeded" });
		expect(result.current).toBe("reseeded");
	});
});
