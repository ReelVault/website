import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Non-TV browsers never load the spatial-navigation engine, so mounting the hook on admin/setup is a no-op. */

ensureDom();

const initCalls = mock(() => () => undefined);
await mock.module("@/utils/tv-device", () => ({ isTvDevice: () => false }));
await mock.module("@/lib/spatial-navigation", () => ({ initSpatialNavigation: initCalls }));

const { cleanup, render } = await import("@testing-library/react");
const { useSpatialNavigation } = await import("@/lib/use-spatial-navigation");

function Probe() {
	useSpatialNavigation();

	return <div data-testid="probe" />;
}

afterEach(() => {
	cleanup();
	initCalls.mockClear();
});
registerDomSuite(() => mock.restore());
afterAll(() => mock.restore());

describe("useSpatialNavigation", () => {
	test("does not initialise spatial navigation on non-TV devices", async () => {
		const view = render(<Probe />);
		await Bun.sleep(10);

		expect(view.getByTestId("probe")).toBeTruthy();
		expect(initCalls).not.toHaveBeenCalled();
	});
});
