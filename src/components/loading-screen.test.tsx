import { afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { LoadingScreen } from "./loading-screen";

/** The global pending screen must announce itself to assistive technology. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

describe("loading screen", () => {
	test("exposes a labelled status region and keeps the bar decorative", () => {
		const view = render(<LoadingScreen />);

		const status = view.getByRole("status");
		expect(status.getAttribute("aria-label")).toBe("Loading…");
		expect(status.querySelector('[aria-hidden="true"]')).not.toBeNull();
	});
});
