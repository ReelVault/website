import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	retries: process.env.CI ? 2 : 0,
	reporter: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: "http://localhost:3000",
		// The dev server sends a strict CSP that blocks the eval-based schema
		// compilation some dependencies do when Vite serves them unbundled.
		// CSP has its own unit tests (server-security.test.ts); the browser suite
		// is here for app behavior, so it bypasses the policy.
		bypassCSP: true,
		trace: "on-first-retry",
		screenshot: "only-on-failure",
	},
	webServer: {
		command: "bun run dev",
		url: "http://localhost:3000",
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
		// Add later when coverage is needed, e.g.:
		// { name: "firefox", use: { ...devices["Desktop Firefox"] } },
		// { name: "webkit", use: { ...devices["Desktop Safari"] } },
		// { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
	],
});
