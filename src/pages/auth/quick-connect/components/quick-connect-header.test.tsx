import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { cleanup, fireEvent, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The shared top bar: the sign-in page's back control runs in place, the other pages keep the back link. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

await mockRouter();

const { QuickConnectHeader } = await import("@/pages/auth/quick-connect/components/quick-connect-header");

afterAll(() => {
	mock.restore();
	unregisterDom();
});
afterEach(() => cleanup());

describe("quick connect header", () => {
	test("a back action runs in place of the back link", () => {
		const onBack = mock(() => undefined);
		const view = render(<QuickConnectHeader hasUser={false} onBack={onBack} />);

		fireEvent.click(view.getByRole("button", { name: "Back to password login" }));

		expect(onBack).toHaveBeenCalledTimes(1);
		expect(view.queryByRole("link", { name: "Back to login" })).toBeNull();
	});

	test("without a back action the back link goes to the login page", () => {
		const view = render(<QuickConnectHeader hasUser={false} />);

		expect(view.getByRole("link", { name: "Back to login" }).getAttribute("href")).toBe("/auth/login");
	});
});
