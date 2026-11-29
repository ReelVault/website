import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { CreateUserRatingRequest, UserRating } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { reelvault } from "@/client/client";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The profile chooses a display scale; the SDK always receives the exact 0–10 value. */

ensureDom();
overwriteGetLocale(() => "en");

const helpers = await import("@/utils/rating-scale");
const { useUserRatingMutations } = await import("@/client/hooks/use-user-rating");
const { RatingFilterControl } = await import("@/pages/web/_libraries/components/library-filter-controls");

const requests: CreateUserRatingRequest[] = [];
const originalRate = reelvault.me.rate.bind(reelvault.me);
reelvault.me.rate = (body: CreateUserRatingRequest): Promise<UserRating> => {
	requests.push(body);

	return Promise.resolve({
		id: "rating-1",
		metadataId: body.metadataId,
		profileId: "profile-1",
		rating: body.rating ?? 0,
		ratingValue: body.ratingValue ?? null,
		createdAt: new Date(),
		updatedAt: new Date(),
	});
};

const noChange = () => undefined;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

beforeEach(() => {
	localStorage.clear();
	requests.length = 0;
});

afterEach(() => cleanup());

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	reelvault.me.rate = originalRate;
	unregisterDom();
});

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

describe("rating mutation payload", () => {
	test("writes the exact value with the matching like/dislike bucket", async () => {
		const { result } = renderHook(() => useUserRatingMutations("title-1"), { wrapper });

		await act(async () => {
			await result.current.rate({ ratingValue: 7, rating: helpers.ratingValueToBucket(7) });
		});

		expect(requests).toEqual([{ metadataId: "title-1", ratingValue: 7, rating: 2 }]);
		await waitFor(() => expect(result.current.isSaving).toBe(false));
	});

	test("a five-star click writes its doubled 0–10 value", async () => {
		const { result } = renderHook(() => useUserRatingMutations("title-2"), { wrapper });
		const value = helpers.ratingValueForStep("five", 3);

		await act(async () => {
			await result.current.rate({ ratingValue: value, rating: helpers.ratingValueToBucket(value) });
		});

		expect(requests[0]?.ratingValue).toBe(6);
		expect(requests[0]?.rating).toBe(1);
	});
});

describe("rating filter display", () => {
	test("describes the stored like bucket on the chosen scale", () => {
		const view = render(<RatingFilterControl value="liked" onChange={noChange} scale="five" counts={{ liked: 4 }} />);

		expect(view.getByRole("button", { name: "Liked (2+/5) 4" })).not.toBeNull();
		expect(view.queryByRole("button", { name: "Liked" })).toBeNull();
	});
});
