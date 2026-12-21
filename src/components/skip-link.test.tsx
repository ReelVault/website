import { afterEach, describe, expect, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { SkipLink } from "./skip-link";

/** The skip link is the layouts' first focusable element and targets the shared main anchor. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

describe("skip link", () => {
	test("points at the main-content anchor and stays hidden until focused", () => {
		const view = render(<SkipLink />);

		const link = view.getByRole("link", { name: m.common_skip_to_main_content() });
		expect(link.getAttribute("href")).toBe("#main-content");
		expect(link.className).toContain("sr-only");
		expect(link.className).toContain("focus:not-sr-only");
	});
});
