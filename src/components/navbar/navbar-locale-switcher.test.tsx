import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The mobile navigation sheet hosts the locale switcher below xl: every
 * supported language is a labelled button and the active one is pressed.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

const setAppLocale = mock((_locale: string) => undefined);
await mock.module("@/utils/locale", () => ({
	getAppLocale: () => "en",
	setAppLocale,
}));

const { NavbarMobileLocaleSwitcher } = await import("./navbar-locale-switcher");

afterEach(() => {
	cleanup();
	setAppLocale.mockClear();
});
registerDomSuite();

describe("NavbarMobileLocaleSwitcher", () => {
	test("lists every language in a labelled group and marks the active one", () => {
		const view = render(<NavbarMobileLocaleSwitcher />);

		const group = view.getByRole("group", { name: "Language" });
		expect(group).toBeTruthy();
		for (const label of ["English", "Polski", "Español", "Deutsch", "Français", "Português", "Italiano"]) {
			expect(view.getByRole("button", { name: label })).toBeTruthy();
		}
		expect(view.getByRole("button", { name: "English" }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByRole("button", { name: "Polski" }).getAttribute("aria-pressed")).toBe("false");
	});

	test("choosing another language switches the app locale", () => {
		const view = render(<NavbarMobileLocaleSwitcher />);

		fireEvent.click(view.getByRole("button", { name: "Polski" }));
		expect(setAppLocale).toHaveBeenCalledWith("pl");
	});
});
