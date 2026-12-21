import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Programmatic scrolling follows the reduced-motion preference instead of always animating. */

ensureDom();

const { getScrollBehavior } = await import("./scroll-behavior");

const originalMatchMedia = window.matchMedia;

function setReducedMotion(matches: boolean) {
	window.matchMedia = (query: string) => {
		const list = originalMatchMedia.call(window, query);
		Object.defineProperty(list, "matches", {
			configurable: true,
			value: query === "(prefers-reduced-motion: reduce)" ? matches : false,
		});

		return list;
	};
}

afterEach(() => {
	window.matchMedia = originalMatchMedia;
});
afterAll(unregisterDom);

describe("scroll behavior", () => {
	test("uses smooth scrolling when reduced motion is not requested", () => {
		setReducedMotion(false);
		expect(getScrollBehavior()).toBe("smooth");
	});

	test("uses instant scrolling when the user prefers reduced motion", () => {
		setReducedMotion(true);
		expect(getScrollBehavior()).toBe("auto");
	});
});
