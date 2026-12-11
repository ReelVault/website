import { expect, type Page, test } from "@playwright/test";
import type { Viewer } from "@/client/hooks/use-viewer";

// Signed-out viewer, served as the separate server, setup and announcement resources: setup is done
// (`next` is not "setup") and there is no session.
const LOGIN_PATH_REGEX = /\/auth\/login$/;

const SIGNED_OUT_BOOTSTRAP: Viewer = {
	server: {
		version: "1.6.1",
		apiContractVersion: "1.6.0",
		minWebVersion: "1.6.0",
		status: "ok",
		capabilities: { downloads: true, trickplay: true },
	},
	setup: { required: false, tokenRequired: false, next: "app" },
	session: null,
	navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
	preferences: null,
};

async function mockApi(page: Page, bootstrap: { body: unknown; status: number }): Promise<void> {
	await page.route("**/v1/**", async (route) => {
		const request = route.request();
		const origin = request.headers().origin ?? "http://localhost:3000";
		const headers = {
			"access-control-allow-credentials": "true",
			"access-control-allow-origin": origin,
		};

		if (request.method() === "OPTIONS") {
			await route.fulfill({
				headers: {
					...headers,
					"access-control-allow-headers": "content-type",
					"access-control-allow-methods": "GET, OPTIONS",
				},
				status: 204,
			});

			return;
		}

		const { pathname } = new URL(request.url());

		const parts: Record<string, unknown> = { "/v1/server": SIGNED_OUT_BOOTSTRAP.server, "/v1/setup": SIGNED_OUT_BOOTSTRAP.setup };

		if (pathname in parts) {
			await route.fulfill({
				body: JSON.stringify(bootstrap.status === 200 ? parts[pathname] : bootstrap.body),
				contentType: "application/json",
				headers,
				status: bootstrap.status,
			});

			return;
		}

		if (pathname === "/v1/announcement") {
			await route.fulfill({
				body: JSON.stringify({ code: "announcement.not_found", message: "No announcement is published" }),
				contentType: "application/json",
				headers,
				status: 404,
			});

			return;
		}

		// SDK routes the shell also probes before/without a session.
		if (pathname === "/v1/me") {
			await route.fulfill({
				body: JSON.stringify({ code: "unauthorized", message: "Unauthorized" }),
				contentType: "application/json",
				headers,
				status: 401,
			});

			return;
		}

		if (pathname === "/v1/health") {
			await route.fulfill({
				body: JSON.stringify({
					apiContractVersion: "1.6.0",
					environment: "development",
					status: "ok",
					subsystems: [],
					timestamp: "2026-01-01T00:00:00.000Z",
					uptime: 0,
				}),
				contentType: "application/json",
				headers,
				status: 200,
			});

			return;
		}

		if (pathname === "/v1/plugins/ui/manifest") {
			await route.fulfill({
				body: JSON.stringify({ plugins: {} }),
				contentType: "application/json",
				headers,
				status: 200,
			});

			return;
		}

		await route.abort("failed");
	});
}

test("shows the login screen for a signed-out bootstrap", async ({ page }) => {
	await mockApi(page, { body: null, status: 200 });

	await page.goto("/");

	await expect(page).toHaveURL(LOGIN_PATH_REGEX);
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
	await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
	await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { exact: true, name: "Sign in" })).toBeVisible();
});

test("shows the server-unreachable state when bootstrap fails", async ({ page }) => {
	await mockApi(page, { body: { code: "server_error", message: "Internal server error" }, status: 500 });

	await page.goto("/");

	await expect(page.getByText("Server unreachable", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { exact: true, name: "Try again" })).toBeVisible();
	await expect(page.getByLabel("Email address")).toHaveCount(0);
});
