import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A 403 screen must not read as an ordinary content-empty state. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { AccessDeniedState } = await import("@/components/auth/auth-state-screens");

afterEach(cleanup);
registerDomSuite();

describe("AccessDeniedState", () => {
	test("uses a distinct refusal panel instead of the shared empty state and can go back", () => {
		const onBack = mock(() => undefined);
		const view = render(<AccessDeniedState onBack={onBack} />);

		expect(view.container.querySelector('[data-slot="access-denied"]')).not.toBeNull();
		expect(view.container.querySelector('[data-slot="empty"]')).toBeNull();
		expect(view.getByRole("heading", { name: m.auth_no_access_title() })).toBeTruthy();
		expect(view.getByText(m.auth_no_access_desc())).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: m.common_back() }));
		expect(onBack).toHaveBeenCalledTimes(1);
	});
});
