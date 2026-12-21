import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The scan duration presets; the custom-time field appears only under the custom preset. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { MediaFileScanConfig } = await import("@/pages/admin/media/$id/_components/media-file-scan-config");

afterEach(cleanup);
afterAll(unregisterDom);

describe("media file scan config", () => {
	test("the custom time field is reachable by its accessible name under the custom preset", () => {
		const view = render(
			<MediaFileScanConfig
				durationPreset="custom"
				onDurationPresetChange={() => undefined}
				customDuration="30"
				onCustomDurationChange={() => undefined}
			/>,
		);

		const field = view.getByRole("spinbutton", { name: "Other time (seconds)" }) as HTMLInputElement;
		expect(field.value).toBe("30");
	});

	test("the active preset announces itself as pressed, the others as not pressed", () => {
		const view = render(
			<MediaFileScanConfig
				durationPreset="60"
				onDurationPresetChange={() => undefined}
				customDuration=""
				onCustomDurationChange={() => undefined}
			/>,
		);

		expect(view.getByRole("button", { name: "Quick (10s)" }).getAttribute("aria-pressed")).toBe("false");
		expect(view.getByRole("button", { name: "Standard (60s)" }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByRole("button", { name: "Full file scan" }).getAttribute("aria-pressed")).toBe("false");
		expect(view.getByRole("button", { name: "Other time (seconds)" }).getAttribute("aria-pressed")).toBe("false");
	});

	test("the custom preset announces itself as pressed while its field is shown", () => {
		const view = render(
			<MediaFileScanConfig
				durationPreset="custom"
				onDurationPresetChange={() => undefined}
				customDuration="30"
				onCustomDurationChange={() => undefined}
			/>,
		);

		expect(view.getByRole("button", { name: "Other time (seconds)" }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByRole("button", { name: "Standard (60s)" }).getAttribute("aria-pressed")).toBe("false");
	});

	test("the custom time field is absent under a preset", () => {
		const view = render(
			<MediaFileScanConfig
				durationPreset="60"
				onDurationPresetChange={() => undefined}
				customDuration=""
				onCustomDurationChange={() => undefined}
			/>,
		);

		expect(view.queryByRole("spinbutton", { name: "Other time (seconds)" })).toBeNull();
	});
});
