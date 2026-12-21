import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The carousel names its region and slides, and arrow keys work from a focused child. */

ensureDom();
overwriteGetLocale(() => "en");

const scrollPrev = mock();
const scrollNext = mock();

await mock.module("embla-carousel-react", () => ({
	default: () => [
		() => undefined,
		{
			scrollPrev,
			scrollNext,
			canScrollPrev: () => true,
			canScrollNext: () => true,
			on: () => undefined,
			off: () => undefined,
		},
	],
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { Carousel, CarouselItem } = await import("@/components/ui/carousel");

afterEach(() => {
	cleanup();
	scrollPrev.mockClear();
	scrollNext.mockClear();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("carousel accessibility", () => {
	test("names the region and each slide", () => {
		const view = render(
			<Carousel ariaLabel="Featured titles">
				<CarouselItem aria-label="Slide 1 of 2">
					<button type="button">First</button>
				</CarouselItem>
				<CarouselItem aria-label="Slide 2 of 2">
					<button type="button">Second</button>
				</CarouselItem>
			</Carousel>,
		);

		expect(view.getByRole("region", { name: "Featured titles" })).toBeTruthy();
		expect(view.getByRole("group", { name: "Slide 1 of 2" })).toBeTruthy();
		expect(view.getByRole("group", { name: "Slide 2 of 2" })).toBeTruthy();
	});

	test("arrow keys scroll the carousel from a focused child", () => {
		const view = render(
			<Carousel ariaLabel="Featured titles">
				<CarouselItem aria-label="Slide 1 of 1">
					<button type="button">First</button>
				</CarouselItem>
			</Carousel>,
		);

		const button = view.getByRole("button", { name: "First" });
		fireEvent.keyDown(button, { key: "ArrowRight" });
		expect(scrollNext).toHaveBeenCalledTimes(1);

		fireEvent.keyDown(button, { key: "ArrowLeft" });
		expect(scrollPrev).toHaveBeenCalledTimes(1);
	});

	test("arrow keys inside a form control stay with the control", () => {
		const view = render(
			<Carousel ariaLabel="Featured titles">
				<CarouselItem aria-label="Slide 1 of 1">
					<input aria-label="Search slides" />
				</CarouselItem>
			</Carousel>,
		);

		const input = view.getByRole("textbox", { name: "Search slides" });
		fireEvent.keyDown(input, { key: "ArrowRight" });
		fireEvent.keyDown(input, { key: "ArrowLeft" });

		expect(scrollNext).not.toHaveBeenCalled();
		expect(scrollPrev).not.toHaveBeenCalled();
	});
});
