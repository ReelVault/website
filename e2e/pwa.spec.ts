import { expect, test } from "@playwright/test";

import { mockApi } from "./fixtures";

// Offline behavior is a built-app behavior: the service worker comes from the
// production build, which CI runs (`E2E_PRODUCTION=1`). The dev server serves no
// sw.js, so there is no worker to go offline with locally.
test.skip(process.env.E2E_PRODUCTION !== "1", "the service worker exists only in the production build (E2E_PRODUCTION=1)");

test("an offline reload is served from the precached app shell", async ({ context, page }) => {
	await mockApi(page);

	await page.goto("/");
	// `ready` resolves once the worker is active. The first load is uncontrolled,
	// so one reload puts the page under it before the offline check.
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await page.reload();
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
	expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

	await context.setOffline(true);
	await page.reload();

	// Without the precached shell this navigation would be a browser error page
	// (ERR_INTERNET_DISCONNECTED), not the app: the mocked /v1 API keeps it bootable.
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();
});
