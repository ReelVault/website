import { expect, test } from "@playwright/test";

import { mockApi, TEST_SERVER } from "./fixtures";

// The bootstrap states the shell must render before anything else: a
// signed-out visitor reaches the login screen, a failing server reaches the
// retryable unreachable screen instead of a blank page or a login form, and an
// older server does not block a newer page. Signed-in flows live in auth.spec.ts.

const SERVER_ERROR = { code: "server_error", message: "Internal server error" };
const CSP_VIOLATION = /content security policy|unsafe-eval|refused to evaluate/i;

test("shows the login screen for a signed-out bootstrap", async ({ page }) => {
	await mockApi(page);

	await page.goto("/");

	// A cold deep link arrives with the guard's `reason`/`redirect` search params; the path is the contract.
	await expect(page).toHaveURL((url) => url.pathname === "/auth/login");
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
	await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
	await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { exact: true, name: "Sign in" })).toBeVisible();
});

test("an older server speaks an older contract without blocking the page", async ({ page }) => {
	// A web UI newer than the server must stay usable; only a server that is newer (or unordered) blocks.
	await mockApi(page, { server: { ...TEST_SERVER, version: "1.6.1", apiContractVersion: "1.6.0" } });

	await page.goto("/");

	await expect(page).toHaveURL((url) => url.pathname === "/auth/login");
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
});

test("shows the server-unreachable state when bootstrap fails", async ({ page }) => {
	await mockApi(page, {
		routes: {
			"/v1/server": { body: SERVER_ERROR, status: 500 },
			"/v1/setup": { body: SERVER_ERROR, status: 500 },
		},
	});

	await page.goto("/");

	await expect(page.getByText("Server unreachable", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { exact: true, name: "Try again" })).toBeVisible();
	await expect(page.getByLabel("Email address")).toHaveCount(0);
});

test.describe("strict CSP boot", () => {
	// Override the behavior-suite default: the app must boot without eval under the server's script-src policy.
	test.use({ bypassCSP: false });

	test("the SPA boots under the strict CSP with no CSP violation", async ({ page }) => {
		const cspErrors: string[] = [];
		page.on("console", (message) => {
			if (message.type() === "error") cspErrors.push(message.text());
		});
		page.on("pageerror", (error) => cspErrors.push(error.message));
		await mockApi(page);

		const response = await page.goto("/");
		const policy = response?.headers()["content-security-policy"] ?? "";
		expect(policy).toContain("script-src");
		expect(policy).not.toContain("unsafe-eval");

		await expect(page).toHaveURL((url) => url.pathname === "/auth/login");
		await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
		expect(cspErrors.filter((text) => CSP_VIOLATION.test(text))).toEqual([]);
	});
});
