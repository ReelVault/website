import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** A bottom sheet keeps its content clear of the phone's home indicator. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { Sheet, SheetContent } = await import("@/components/ui/sheet");

afterEach(cleanup);
afterAll(unregisterDom);

describe("sheet content", () => {
	test("bottom sheets reserve the bottom safe-area inset", () => {
		const view = render(
			<Sheet open>
				<SheetContent side="bottom">
					<p>Sheet body</p>
				</SheetContent>
			</Sheet>,
		);

		const popup = view.baseElement.querySelector('[data-slot="sheet-content"]');
		expect(popup?.className).toContain("data-[side=bottom]:pb-[calc(1rem+env(safe-area-inset-bottom))]");
	});
});
