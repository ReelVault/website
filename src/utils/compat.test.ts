import { afterEach, describe, expect, test } from "bun:test";

import { findLast, hasOwn, toReversed, toSorted } from "@/utils/compat";

const nativeToSorted = Array.prototype.toSorted;
const nativeToReversed = Array.prototype.toReversed;
const nativeFindLast = Array.prototype.findLast;
const nativeHasOwn = Object.hasOwn;

afterEach(() => {
	Reflect.set(Array.prototype, "toSorted", nativeToSorted);
	Reflect.set(Array.prototype, "toReversed", nativeToReversed);
	Reflect.set(Array.prototype, "findLast", nativeFindLast);
	Reflect.set(Object, "hasOwn", nativeHasOwn);
});

describe("toSorted", () => {
	test("returns a new, ordered array without touching the input", () => {
		const input = [3, 1, 2];
		const result = toSorted(input, (a, b) => a - b);

		expect(result).toEqual([1, 2, 3]);
		expect(input).toEqual([3, 1, 2]);
		expect(result).not.toBe(input);
	});

	test("uses the default string ordering when no comparator is given", () => {
		expect(toSorted(["b", "a", "c"])).toEqual(["a", "b", "c"]);
	});

	test("keeps a readonly input immutable", () => {
		const input: readonly number[] = [2, 3, 1];
		expect(toSorted(input, (a, b) => a - b)).toEqual([1, 2, 3]);
		expect(input).toEqual([2, 3, 1]);
	});
});

describe("toReversed", () => {
	test("returns a new, reversed array without touching the input", () => {
		const input = [1, 2, 3];
		const result = toReversed(input);

		expect(result).toEqual([3, 2, 1]);
		expect(input).toEqual([1, 2, 3]);
		expect(result).not.toBe(input);
	});
});

describe("findLast", () => {
	test("returns the last matching element", () => {
		const values = [
			{ id: 1, match: true },
			{ id: 2, match: false },
			{ id: 3, match: true },
		];

		expect(findLast(values, (value) => value.match)).toBe(values[2]);
		expect(findLast(values, () => false)).toBeUndefined();
	});

	test("passes the value, its index and the original array to the predicate", () => {
		const values = ["a", "b", "c"];
		const seen: Array<[string, number, readonly string[]]> = [];

		findLast(values, (value, index, array) => {
			seen.push([value, index, array]);

			return false;
		});

		expect(seen).toEqual([
			["c", 2, values],
			["b", 1, values],
			["a", 0, values],
		]);
	});
});

describe("hasOwn", () => {
	test("only accepts own properties, including symbol keys", () => {
		const symbol = Symbol("key");
		const value = { own: undefined, [symbol]: 1 };

		expect(hasOwn(value, "own")).toBe(true);
		expect(hasOwn(value, symbol)).toBe(true);
		expect(hasOwn(value, "toString")).toBe(false);
	});
});

describe("missing native methods", () => {
	test("toSorted still sorts a copy", () => {
		Reflect.set(Array.prototype, "toSorted", undefined);
		const input = [3, 1, 2];
		const result = toSorted(input, (a, b) => a - b);

		expect(result).toEqual([1, 2, 3]);
		expect(input).toEqual([3, 1, 2]);
		expect(result).not.toBe(input);
	});

	test("toReversed still reverses a copy", () => {
		Reflect.set(Array.prototype, "toReversed", undefined);
		const input = [1, 2, 3];
		const result = toReversed(input);

		expect(result).toEqual([3, 2, 1]);
		expect(input).toEqual([1, 2, 3]);
	});

	test("findLast still walks backwards and visits undefined elements", () => {
		Reflect.set(Array.prototype, "findLast", undefined);
		const values = [1, undefined, 3];
		const seen: number[] = [];

		expect(findLast(values, (value) => value === 3)).toBe(3);
		expect(findLast(values, (value) => value === 1)).toBe(1);
		expect(
			findLast(values, (value, index) => {
				seen.push(index);

				return value === undefined;
			}),
		).toBeUndefined();
		expect(seen).toEqual([2, 1]);
	});

	test("hasOwn still distinguishes own from inherited properties", () => {
		Reflect.set(Object, "hasOwn", undefined);
		const symbol = Symbol("key");
		const value = { own: 1, [symbol]: 2 };

		expect(hasOwn(value, "own")).toBe(true);
		expect(hasOwn(value, symbol)).toBe(true);
		expect(hasOwn(value, "toString")).toBe(false);
	});
});
