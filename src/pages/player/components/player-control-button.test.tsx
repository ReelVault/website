import { afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { TooltipProvider } = await import("@/components/ui/tooltip");
const { PlayerControlButton } = await import("@/pages/player/components/player-control-button");

afterEach(cleanup);
registerDomSuite();

describe("PlayerControlButton accessible name", () => {
	test("applies the required ariaLabel to the rendered control even when the trigger has no label", () => {
		const view = render(
			<TooltipProvider>
				<PlayerControlButton description="Settings" ariaLabel="Open playback settings" render={<button type="button" />}>
					<span>icon</span>
				</PlayerControlButton>
			</TooltipProvider>,
		);

		expect(view.getByRole("button", { name: "Open playback settings" })).toBeTruthy();
	});
});
