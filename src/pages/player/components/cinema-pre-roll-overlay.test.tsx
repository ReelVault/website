import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { CinemaPreRollOverlay } = await import("@/pages/player/components/cinema-pre-roll-overlay");

afterEach(() => {
	cleanup();
});

describe("cinema pre-roll overlay", () => {
	test("encodes a trailer key as a single embed path segment", () => {
		const view = render(
			<CinemaPreRollOverlay entries={[{ kind: "youtube", key: "abc123/../evil?autoplay=0&x=1", title: "Trailer" }]} onDone={mock()} />,
		);
		const iframe = view.container.querySelector("iframe");
		const src = iframe?.getAttribute("src") ?? "";

		expect(src).toContain("/embed/abc123%2F..%2Fevil%3Fautoplay%3D0%26x%3D1?autoplay=1&");
		expect(new URL(src).searchParams.get("autoplay")).toBe("1");
		expect(new URL(src).searchParams.get("x")).toBeNull();
	});
});
