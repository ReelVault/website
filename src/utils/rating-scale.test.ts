import { beforeEach, describe, expect, test } from "bun:test";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The profile chooses a display scale; the SDK always receives the exact 0–10 value. */

ensureDom();

const helpers = await import("@/utils/rating-scale");

beforeEach(() => {
	localStorage.clear();
});

registerDomSuite();

describe("rating scale conversion", () => {
	test("steps map to exact values and back", () => {
		expect(helpers.ratingScaleSteps("like")).toEqual([0, 5, 10]);
		expect(helpers.ratingScaleSteps("five")).toEqual([1, 2, 3, 4, 5]);
		expect(helpers.ratingScaleSteps("ten")).toHaveLength(10);
		expect(helpers.ratingValueForStep("five", 4)).toBe(8);
		expect(helpers.stepForRatingValue("five", 7)).toBe(4);
		expect(helpers.stepForRatingValue("ten", 7)).toBe(7);
	});

	test("fractional and whole values are shown per scale", () => {
		expect(helpers.formatRatingValue(7, "ten")).toBe("7/10");
		expect(helpers.formatRatingValue(7, "five")).toBe("3.5/5");
		expect(helpers.formatRatingValue(8, "five")).toBe("4/5");
		expect(helpers.formatRatingValue(null, "ten")).toBe("");
	});

	test("legacy like buckets stay compatible with the exact scale", () => {
		expect(helpers.legacyRatingValue(0)).toBe(0);
		expect(helpers.legacyRatingValue(1)).toBe(5);
		expect(helpers.legacyRatingValue(2)).toBe(10);
		expect(helpers.legacyRatingValue(null)).toBeNull();
		expect(helpers.ratingValueToBucket(3)).toBe(0);
		expect(helpers.ratingValueToBucket(5)).toBe(1);
		expect(helpers.ratingValueToBucket(8)).toBe(2);
	});
});

describe("rating scale persistence", () => {
	test("stores the scale per profile and resets to like", () => {
		const seen: Array<string | null> = [];
		const unsubscribe = helpers.subscribeRatingScale(() => seen.push(helpers.getRatingScale("profile-1")));

		helpers.setRatingScale("profile-1", "ten");
		expect(helpers.getRatingScale("profile-1")).toBe("ten");
		expect(localStorage.getItem("reelvault:web:ratingScale:profile-1")).toBe("ten");
		expect(helpers.getRatingScale("profile-2")).toBe("like");

		helpers.resetRatingScale("profile-1");
		expect(helpers.getRatingScale("profile-1")).toBe("like");
		expect(localStorage.getItem("reelvault:web:ratingScale:profile-1")).toBeNull();
		expect(seen).toEqual(["ten", "like"]);
		unsubscribe();
	});

	test("invalid stored values fall back to like", () => {
		localStorage.setItem("reelvault:web:ratingScale:profile-1", "hundred");

		expect(helpers.getRatingScale("profile-1")).toBe("like");
	});
});
