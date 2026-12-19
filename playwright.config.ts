import { defineConfig, devices } from "@playwright/test";

/** Nightly-only browser matrix (DECISIONS-testing 26-F-05/29-F-21/30-F-01): the blocking PR run stays Chromium. */
const browserMatrix = process.env.E2E_BROWSER_MATRIX === "1";
/** CI exercises the artifact users get (`server.ts` over `dist/`); locally the dev server keeps hot reload. */
const productionServer = process.env.E2E_PRODUCTION === "1";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: "http://localhost:3000",
		// Pinned so English text selectors and date rendering do not depend on the runner's locale.
		locale: "en-US",
		timezoneId: "UTC",
		// Most specs exercise app behavior against a mocked API and bypass the
		// production CSP. The strict-CSP boot test in e2e/smoke.spec.ts overrides
		// this with `bypassCSP: false`; header contents have their own unit tests
		// in server-security.test.ts.
		bypassCSP: true,
		trace: "on-first-retry",
		screenshot: "only-on-failure",
	},
	webServer: {
		command: productionServer ? "bun run build && bun run start" : "bun run dev",
		// The standalone server only injects the same-origin API marker (and proxies) when a target is configured.
		env: { REELVAULT_API_URL: "http://127.0.0.1:3030" },
		url: "http://localhost:3000",
		reuseExistingServer: !process.env.CI,
		// Production mode includes the Vite build; a slow 4-core CI runner needs more than the old 120 s.
		timeout: 300_000,
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
		// The nightly matrix runs the smoke specs on the declared targets; a flake here never blocks a release.
		...(browserMatrix
			? [
					{ name: "firefox", use: { ...devices["Desktop Firefox"] } },
					{ name: "webkit", use: { ...devices["Desktop Safari"] } },
					{ name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
				]
			: []),
	],
});
