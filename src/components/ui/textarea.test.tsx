import { afterEach, describe, expect, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { Textarea } from "./textarea";

const { cleanup, render } = await import("@testing-library/react");

ensureDom();
afterEach(cleanup);
registerDomSuite();

describe("Textarea", () => {
	test("provides a rows fallback for browsers without field-sizing-content", () => {
		const view = render(<Textarea aria-label="Notes" />);
		expect((view.getByLabelText("Notes") as HTMLTextAreaElement).getAttribute("rows")).toBe("3");
	});

	test("keeps an explicit rows prop", () => {
		const view = render(<Textarea aria-label="Notes" rows={6} />);
		expect((view.getByLabelText("Notes") as HTMLTextAreaElement).getAttribute("rows")).toBe("6");
	});
});
