import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { AudioDelayControl } = await import("@/pages/player/components/player-audio-delay-control");

afterEach(cleanup);
afterAll(() => {
	overwriteGetLocale(() => "en");
	unregisterDom();
});

describe("audio delay control", () => {
	test("shows the current value and steps by a literal tenth", () => {
		const onChange = mock();
		const view = render(<AudioDelayControl value={0.2} onChange={onChange} />);

		expect(view.getByText("+0.2s")).toBeTruthy();
		const slider = view.getByLabelText("Audio delay in seconds");
		expect(slider.getAttribute("value")).toBe("0.2");
		expect(slider.getAttribute("min")).toBe("-5");
		expect(slider.getAttribute("max")).toBe("5");
		expect(slider.getAttribute("step")).toBe("0.1");

		fireEvent.click(view.getByRole("button", { name: "+0.1s" }));
		expect(onChange).toHaveBeenCalledWith(0.3);
	});

	test("explains that negative values are not applied", () => {
		const note = "Browsers cannot shift audio earlier than the video. A negative value is shown, but the applied delay stays at zero.";
		const negative = render(<AudioDelayControl value={-1} onChange={mock()} />);
		expect(negative.getByText(note)).toBeTruthy();
		expect(negative.getByLabelText("Audio delay in seconds").getAttribute("value")).toBe("-1");
		cleanup();

		const positive = render(<AudioDelayControl value={0.5} onChange={mock()} />);
		expect(positive.queryByText(note)).toBeNull();
	});

	test("resets to zero only when a delay is set", () => {
		const disabled = render(<AudioDelayControl value={0} onChange={mock()} />);
		expect((disabled.getByRole("button", { name: "Reset delay" }) as HTMLButtonElement).disabled).toBe(true);
		cleanup();

		const onChange = mock();
		const view = render(<AudioDelayControl value={1.4} onChange={onChange} />);
		fireEvent.click(view.getByRole("button", { name: "Reset delay" }));
		expect(onChange).toHaveBeenCalledWith(0);
	});
});
