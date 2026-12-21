import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { useState } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const ASS_DESCRIPTION_REGEX = /ASS\/SSA styling/;

const { cleanup, fireEvent, render, within } = await import("@testing-library/react");
const { AssBurnInConfirmation } = await import("@/pages/player/components/player-ass-burn-in-confirmation");

function Harness() {
	const [selected, setSelected] = useState("previous-track");
	const [open, setOpen] = useState(true);

	return (
		<>
			<output data-testid="selected">{selected}</output>
			<AssBurnInConfirmation
				open={open}
				onCancel={() => setOpen(false)}
				onConfirm={() => {
					setSelected("ass-track");
					setOpen(false);
				}}
			/>
		</>
	);
}

afterEach(cleanup);
afterAll(() => {
	overwriteGetLocale(() => "en");
	unregisterDom();
});

describe("ASS burn-in confirmation", () => {
	test("explains why the track needs burn-in", () => {
		const view = render(<Harness />);
		const dialog = within(view.baseElement);
		expect(dialog.getByText("Use ASS subtitles with burn-in?")).toBeTruthy();
		expect(dialog.getByText(ASS_DESCRIPTION_REGEX)).toBeTruthy();
	});

	test("cancel keeps the previously selected track", () => {
		const view = render(<Harness />);
		fireEvent.click(within(view.baseElement).getByRole("button", { name: "Cancel" }));

		expect(view.getByTestId("selected").textContent).toBe("previous-track");
	});

	test("confirm selects the ASS track", () => {
		const view = render(<Harness />);
		fireEvent.click(within(view.baseElement).getByRole("button", { name: "Select anyway" }));

		expect(view.getByTestId("selected").textContent).toBe("ass-track");
	});
});
