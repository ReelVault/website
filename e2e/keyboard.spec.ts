import { expect, type Page, test } from "@playwright/test";

import { EMPTY_PAGE, mockApi, signedInSession, TEST_PREFERENCES, testAuthProfile, testProfile } from "./fixtures";

// Keyboard order is the TV/remote contract: focus moves through the login form
// in reading order, walks back with Shift+Tab and never traps.
test("the login form is fully reachable from the keyboard in reading order", async ({ page }) => {
	await mockApi(page);
	await page.goto("/");

	const email = page.getByLabel("Email address", { exact: true });
	const password = page.getByLabel("Password", { exact: true });
	const showPassword = page.getByRole("button", { name: "Show password" });
	const signIn = page.getByRole("button", { exact: true, name: "Sign in" });

	// The email field autofocuses: a cold load does not start at the top of the document.
	await expect(email).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(password).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(showPassword).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(signIn).toBeFocused();
	// Shift+Tab walks the same order backwards.
	await page.keyboard.press("Shift+Tab");
	await expect(showPassword).toBeFocused();

	// Enter on the password toggle flips the input type and must not submit the form.
	await page.keyboard.press("Enter");
	await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
	await expect(page.getByRole("button", { name: "Hide password" })).toBeFocused();
});

async function mockSignedInPage(page: Page): Promise<void> {
	const active = testAuthProfile({ id: "profile-1", name: "Main Profile" });
	await mockApi(page, {
		routes: {
			"/v1/me": { body: signedInSession(active) },
			"/v1/me/profiles": { body: { ...EMPTY_PAGE, data: [testProfile({ id: active.id, name: active.name })] } },
			"/v1/me/profiles/profile-1/preferences": { body: TEST_PREFERENCES },
			"/v1/libraries": { body: EMPTY_PAGE },
		},
	});
}

test("the mobile navigation sheet opens from the keyboard, hosts the locale switcher and closes with Escape", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockSignedInPage(page);
	await page.goto("/search");

	const trigger = page.getByRole("button", { name: "Open mobile menu" });
	await expect(trigger).toBeVisible();
	await trigger.focus();
	await page.keyboard.press("Enter");

	const group = page.getByRole("group", { name: "Language" });
	await expect(group).toBeVisible();
	await expect(group.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");

	await page.keyboard.press("Escape");
	await expect(group).toBeHidden();
	await expect(trigger).toBeFocused();
});

test("choosing a language in the mobile sheet with the keyboard switches the UI", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockSignedInPage(page);
	await page.goto("/search");

	await page.getByRole("button", { name: "Open mobile menu" }).click();
	const polish = page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Polski" });
	await polish.focus();
	await page.keyboard.press("Enter");

	await expect(page.getByRole("button", { name: "Otwórz menu mobilne" })).toBeVisible({ timeout: 15_000 });
});
