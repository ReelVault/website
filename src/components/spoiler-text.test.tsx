import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The reveal is per summary; a watched title never renders the hidden state. */

ensureDom();
overwriteGetLocale(() => "en");

let spoilerFree = true;

await mock.module("@/client/hooks/use-spoiler-free", () => ({
	useSpoilerFree: () => spoilerFree,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { SpoilerText } = await import("@/components/spoiler-text");

beforeEach(() => {
	spoilerFree = true;
});

afterEach(() => cleanup());
afterAll(() => unregisterDom());

const SUMMARY = "The butler did it";
const REVEAL_NAME = /show anyway/i;

describe("SpoilerText", () => {
	test("unwatched summaries are hidden until Show anyway", () => {
		const view = render(<SpoilerText text={SUMMARY} watched={false} />);

		expect(view.container.textContent).toContain("Spoiler hidden");
		expect(view.container.textContent).not.toContain(SUMMARY);

		fireEvent.click(view.getByRole("button", { name: REVEAL_NAME }));

		expect(view.container.textContent).toContain(SUMMARY);
		expect(view.container.textContent).not.toContain("Spoiler hidden");
	});

	test("watched titles show the synopsis without a hidden state", () => {
		const view = render(<SpoilerText text={SUMMARY} watched />);

		expect(view.container.textContent).toContain(SUMMARY);
		expect(view.container.textContent).not.toContain("Spoiler hidden");
		expect(view.queryByRole("button", { name: REVEAL_NAME })).toBeNull();
	});

	test("changing to watched removes the hidden synopsis", () => {
		const view = render(<SpoilerText text={SUMMARY} watched={false} />);

		expect(view.container.textContent).toContain("Spoiler hidden");

		view.rerender(<SpoilerText text={SUMMARY} watched />);

		expect(view.container.textContent).toContain(SUMMARY);
		expect(view.container.textContent).not.toContain("Spoiler hidden");
	});

	test("mode off always shows the summary", () => {
		spoilerFree = false;
		const view = render(<SpoilerText text={SUMMARY} watched={false} />);

		expect(view.container.textContent).toContain(SUMMARY);
	});
});
