import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Details rating buttons follow the profile scale while writing the exact 0–10 value. */

ensureDom();
overwriteGetLocale(() => "en");

let scale: "like" | "five" | "ten" = "ten";
const rated: Array<{ ratingValue: number; rating: number }> = [];
let removed = 0;

async function installMocks() {
	const details = await import("@/client/hooks/use-metadata-queries");
	const ratingScale = await import("@/client/hooks/use-rating-scale");
	const userRating = await import("@/client/hooks/use-user-rating");

	await mock.module("@/client/hooks/use-metadata-queries", () => ({
		...details,
		useDetailsView: () => ({ data: { userState: { rating: 2, ratingValue: 7 } }, isLoading: false }),
	}));
	await mock.module("@/client/hooks/use-rating-scale", () => ({ ...ratingScale, useRatingScale: () => scale }));
	await mock.module("@/client/hooks/use-user-rating", () => ({
		...userRating,
		useUserRatingMutations: () => ({
			rate: (selection: { ratingValue: number; rating: number }) => {
				rated.push(selection);

				return Promise.resolve(undefined);
			},
			removeRating: () => {
				removed += 1;

				return Promise.resolve(undefined);
			},
			isSaving: false,
		}),
	}));
}

await installMocks();
const { DetailsUserRating } = await import("@/pages/web/details/components/details-user-rating");

beforeEach(async () => {
	scale = "ten";
	await installMocks();
	rated.length = 0;
	removed = 0;
});

afterEach(() => cleanup());
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("DetailsUserRating scale", () => {
	test("ten scale renders whole-number buttons and the current exact value", () => {
		const view = render(<DetailsUserRating metadataId="title-1" />);

		expect(view.getByRole("button", { name: "Rate 7 out of 10" }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByText("7/10")).not.toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Rate 9 out of 10" }));
		expect(rated).toEqual([{ ratingValue: 9, rating: 2 }]);
	});

	test("five scale shows halves and sends the doubled value", () => {
		scale = "five";
		const view = render(<DetailsUserRating metadataId="title-1" />);

		expect(view.getByText("3.5/5")).not.toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Rate 4 out of 5" }));
		expect(rated).toEqual([{ ratingValue: 8, rating: 2 }]);
	});

	test("like scale keeps thumbs and toggles the stored value off", () => {
		scale = "like";
		const view = render(<DetailsUserRating metadataId="title-1" />);

		expect(view.getByRole("button", { name: "I love it" }).getAttribute("aria-pressed")).toBe("true");
		fireEvent.click(view.getByRole("button", { name: "I love it" }));
		expect(removed).toBe(1);
		expect(rated).toEqual([]);
	});
});
