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
