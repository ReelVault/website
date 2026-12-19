import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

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
