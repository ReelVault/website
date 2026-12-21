import { describe, expect, test } from "bun:test";

import { capitalizeEndonym, splitGraphemes } from "@/utils/locales";

const nativeSegmenter = Intl.Segmenter;

class StubSegmenter {
	static calls = 0;

	segment(input: string): Iterable<{ segment: string }> {
		StubSegmenter.calls++;

		return Array.from(input, (segment) => ({ segment }));
	}
}

function ThrowingSegmenter(): never {
	throw new Error("Segmenter unavailable");
}

describe("capitalizeEndonym", () => {
	test("uses Intl.Segmenter when the runtime provides it", () => {
		StubSegmenter.calls = 0;
		Reflect.set(Intl, "Segmenter", StubSegmenter);

		try {
			expect(capitalizeEndonym("école")).toBe("École");
			expect(StubSegmenter.calls).toBe(1);
		} finally {
			Reflect.set(Intl, "Segmenter", nativeSegmenter);
		}
	});

	test("falls back when Intl.Segmenter is missing", () => {
		Reflect.set(Intl, "Segmenter", undefined);

		try {
			expect(capitalizeEndonym("école")).toBe("École");
			expect(capitalizeEndonym("e\u0301clair")).toBe("E\u0301clair");
			expect(capitalizeEndonym("")).toBe("");
		} finally {
			Reflect.set(Intl, "Segmenter", nativeSegmenter);
		}
	});

	test("falls back when the Segmenter constructor throws", () => {
		Reflect.set(Intl, "Segmenter", ThrowingSegmenter);

		try {
			expect(capitalizeEndonym("polski")).toBe("Polski");
		} finally {
			Reflect.set(Intl, "Segmenter", nativeSegmenter);
		}
	});

	test("handles empty labels with the native segmenter too", () => {
		expect(capitalizeEndonym("")).toBe("");
	});
});

describe("splitGraphemes", () => {
	test("keeps combining marks and variation selectors with their base", () => {
		expect(splitGraphemes("e\u0301x")).toEqual(["e\u0301", "x"]);
		expect(splitGraphemes("❤️x")).toEqual(["❤️", "x"]);
	});

	test("keeps ZWJ sequences together", () => {
		expect(splitGraphemes("a\u200Db")).toEqual(["a\u200Db"]);
	});

	test("returns no clusters for an empty label", () => {
		expect(splitGraphemes("")).toEqual([]);
	});
});
