import { expect, test } from "@playwright/test";

import { EMPTY_PAGE, mockApi, SIGNED_OUT_SESSION, signedInSession, TEST_LOGIN, testAuthProfile, testProfile } from "./fixtures";

// Signed-in paths the smoke suite never reached: the login form, choosing a
// profile, and an expired session landing back on login. Every read is mocked;
// no server is needed.

const MAIN_PROFILE_BUTTON = /Main Profile/;

test("signing in from the login form lands on profile selection", async ({ page }) => {
	let session = SIGNED_OUT_SESSION;

	await mockApi(page, {
		routes: {
			"/v1/auth/login": { body: TEST_LOGIN },
			// The server answers /me with the new session after the login call.
			"/v1/me": () => ({ body: session }),
			"/v1/me/profiles": { body: { ...EMPTY_PAGE, data: [testProfile({ name: "Main Profile" })] } },
			"/v1/profile-policies": { body: [] },
		},
	});
	await page.goto("/");

	await page.getByLabel("Email address", { exact: true }).fill("test@example.com");
	await page.getByLabel("Password", { exact: true }).fill("correct horse battery staple");
	session = signedInSession(null);
	await page.getByRole("button", { exact: true, name: "Sign in" }).click();

	await expect(page).toHaveURL((url) => url.pathname === "/auth/profiles");
	await expect(page.getByRole("button", { name: MAIN_PROFILE_BUTTON })).toBeVisible();
});

test("choosing a profile opens the dashboard", async ({ page }) => {
	const active = testAuthProfile({ id: "profile-1", name: "Main Profile" });

	await mockApi(page, {
		routes: {
			"/v1/me": { body: signedInSession(active) },
			"/v1/me/profiles": { body: { ...EMPTY_PAGE, data: [testProfile({ id: active.id, name: active.name })] } },
			"/v1/profile-policies": { body: [] },
			"/v1/me/sessions/current": { body: { success: true } },
		},
	});

	await page.goto("/auth/profiles");
	await page.getByRole("button", { name: "Main Profile" }).click();

	await expect(page).toHaveURL((url) => url.pathname === "/dashboard");
});

test("an expired session returns to login with the notice", async ({ page }) => {
	// The default mock answers /me with the anonymous 401, which the guard
	// classifies as an expired session on a protected deep link.
	await mockApi(page);

	await page.goto("/dashboard");

	await expect(page).toHaveURL((url) => url.pathname === "/auth/login" && url.searchParams.get("reason") === "session_expired");
	await expect(page.getByRole("status")).toContainText("Your session has expired");
});
