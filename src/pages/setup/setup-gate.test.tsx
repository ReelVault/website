import { afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A known setup status from the cache keeps the wizard on screen when a
 * background refetch fails; the full error screen is only for a status read
 * that never produced data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { SetupGate } = await import("@/pages/setup/setup-gate");

afterEach(() => {
	cleanup();
});
registerDomSuite(() => mock.restore());

describe("setup gate", () => {
	test("a failed status read with no cached status shows the error screen with a retry", () => {
		const view = render(
			<SetupGate statusLoading={false} statusError statusHasData={false} isRequired setupSuccess={false} onRetry={() => undefined}>
				<div>wizard step</div>
			</SetupGate>,
		);

		expect(view.getByText("Could not check the server configuration")).toBeTruthy();
		expect(view.queryByText("wizard step")).toBeNull();
	});

	test("a failed status refetch with a cached status keeps the wizard", () => {
		const view = render(
			<SetupGate statusLoading={false} statusError statusHasData isRequired setupSuccess={false} onRetry={() => undefined}>
				<div>wizard step</div>
			</SetupGate>,
		);

		expect(view.getByText("wizard step")).toBeTruthy();
		expect(view.queryByText("Could not check the server configuration")).toBeNull();
	});
});
