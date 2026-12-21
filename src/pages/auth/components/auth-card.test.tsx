import { afterEach, describe, expect, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Auth pages have a logo link before the main landmark, so the shared skip link targets it first. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { AuthPageShell } = await import("@/pages/auth/components/auth-card");

afterEach(cleanup);
registerDomSuite();

describe("AuthPageShell", () => {
	test("renders the skip link and the main landmark anchor", () => {
		const view = render(
			<AuthPageShell>
				<p>form content</p>
			</AuthPageShell>,
		);

		const skip = view.getByRole("link", { name: m.common_skip_to_main_content() });
		expect(skip.getAttribute("href")).toBe("#main-content");
		const main = view.container.querySelector("main#main-content");
		expect(main).not.toBeNull();
		expect(main?.getAttribute("tabindex")).toBe("-1");
	});
});
