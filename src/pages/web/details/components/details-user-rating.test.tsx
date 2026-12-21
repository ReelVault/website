import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { cleanup, fireEvent, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Details rating buttons write the 0–2 bucket (0 disliked, 1 liked, 2 loved). */

ensureDom();
overwriteGetLocale(() => "en");

let currentRating: number | null = 2;
const rated: number[] = [];
let removed = 0;

async function installMocks() {
	const userRating = await import("@/client/hooks/use-user-rating");

	await mock.module("@/client/hooks/use-user-rating", () => ({
		...userRating,
		useUserRating: () => ({ rating: currentRating, isLoading: false }),
		useUserRatingMutations: () => ({
			rate: (rating: number) => {
				rated.push(rating);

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
	currentRating = 2;
	await installMocks();
	rated.length = 0;
	removed = 0;
});

afterEach(() => cleanup());
registerDomSuite(() => {
	mock.restore();
});

describe("DetailsUserRating bucket", () => {
	test("shows the current bucket as pressed", () => {
		const view = render(<DetailsUserRating metadataId="title-1" />);

		expect(view.getByRole("button", { name: "I don't like it" }).getAttribute("aria-pressed")).toBe("false");
		expect(view.getByRole("button", { name: "I like it" }).getAttribute("aria-pressed")).toBe("false");
		expect(view.getByRole("button", { name: "I love it" }).getAttribute("aria-pressed")).toBe("true");
	});

	test("sends the 0, 1 and 2 buckets", () => {
		currentRating = null;
		const view = render(<DetailsUserRating metadataId="title-1" />);

		expect(view.queryByRole("button", { name: "Delete" })).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "I don't like it" }));
		fireEvent.click(view.getByRole("button", { name: "I like it" }));
		fireEvent.click(view.getByRole("button", { name: "I love it" }));
		expect(rated).toEqual([0, 1, 2]);
		expect(removed).toBe(0);
	});

	test("toggles the current bucket off", () => {
		currentRating = 1;
		const view = render(<DetailsUserRating metadataId="title-1" />);

		fireEvent.click(view.getByRole("button", { name: "I like it" }));
		expect(removed).toBe(1);
		expect(rated).toEqual([]);
	});

	test("the Delete button removes the rating", () => {
		const view = render(<DetailsUserRating metadataId="title-1" />);

		fireEvent.click(view.getByRole("button", { name: "Delete" }));
		expect(removed).toBe(1);
		expect(rated).toEqual([]);
	});
});
