import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { EMPTY_PAGE, mockApi, signedInSession, TEST_PREFERENCES, testAuthProfile, testProfile } from "./fixtures";

// Runtime accessibility smoke against the mocked API: the signed-out login
// screen and the signed-in mobile navigation sheet must pass WCAG A/AA.
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test("the login screen has no WCAG A/AA axe violations", async ({ page }) => {
	await mockApi(page);
	await page.goto("/");
	await expect(page.getByRole("heading", { exact: true, name: "Welcome." })).toBeVisible();

	const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

	expect(results.violations).toEqual([]);
});

test("the mobile navigation sheet has no WCAG A/AA axe violations", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const active = testAuthProfile({ id: "profile-1", name: "Main Profile" });
	await mockApi(page, {
		routes: {
			"/v1/me": { body: signedInSession(active) },
			"/v1/me/profiles": { body: { ...EMPTY_PAGE, data: [testProfile({ id: active.id, name: active.name })] } },
			"/v1/me/profiles/profile-1/preferences": { body: TEST_PREFERENCES },
			"/v1/libraries": { body: EMPTY_PAGE },
		},
	});
	await page.goto("/search");
	await page.getByRole("button", { name: "Open mobile menu" }).click();
	await expect(page.getByRole("group", { name: "Language" })).toBeVisible();

	// The decorative, aria-hidden footer watermark sits behind the modal; scan
	// the open sheet itself (the new mobile locale switcher and nav rows).
	const results = await new AxeBuilder({ page }).include('[data-slot="sheet-content"]').withTags(WCAG_TAGS).analyze();

	expect(results.violations).toEqual([]);
});
