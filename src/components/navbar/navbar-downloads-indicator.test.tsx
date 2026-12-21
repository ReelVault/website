import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The indicator links to the downloads page, so it follows the server's
 * `downloads` navigation id: hidden when the profile policy blocks downloads,
 * shown while navigation is unavailable (the helper's offline fallback).
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

await mockRouter();

interface NavigationLike {
	admin: string[];
	user: string[];
	hidden: string[];
	pluginPages: string[];
}

let navigation: NavigationLike | null = null;
let downloadsEnabled: boolean | undefined;
const ACTIVE_JOB = { id: "job-1", status: "processing", progressPercent: 40 };

const viewerHooks = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewerHooks,
	useMeNavigation: () => ({ navigation, isLoading: false }),
}));

const downloadsHooks = await import("@/client/hooks/use-downloads");
await mock.module("@/client/hooks/use-downloads", () => ({
	...downloadsHooks,
	useUserDownloads: (_params?: unknown, options?: { enabled?: boolean }) => {
		downloadsEnabled = options?.enabled;

		return { data: [ACTIVE_JOB] };
	},
}));

const { NavbarDownloadsIndicator } = await import("./navbar-downloads-indicator");

afterEach(() => {
	cleanup();
	navigation = null;
	downloadsEnabled = undefined;
});
registerDomSuite(() => mock.restore());

const DOWNLOADS_IN_PROGRESS = /downloads in progress/;
const OFFERED: NavigationLike = { admin: [], user: ["downloads"], hidden: [], pluginPages: [] };
const POLICY_HIDDEN: NavigationLike = { admin: [], user: ["my"], hidden: ["downloads"], pluginPages: [] };

describe("NavbarDownloadsIndicator", () => {
	test("links to the downloads page while a download runs and the server offers downloads", () => {
		navigation = OFFERED;
		const view = render(<NavbarDownloadsIndicator />);

		const link = view.getByRole("link", { name: DOWNLOADS_IN_PROGRESS });
		expect(link.getAttribute("href")).toBe("/downloads");
		expect(downloadsEnabled).not.toBe(false);
	});

	test("renders nothing and asks for no downloads while the server hides downloads", () => {
		navigation = POLICY_HIDDEN;
		const view = render(<NavbarDownloadsIndicator />);

		expect(view.container.textContent).toBe("");
		expect(downloadsEnabled).toBe(false);
	});

	test("keeps the indicator while navigation is unavailable (offline fallback)", () => {
		navigation = null;
		const view = render(<NavbarDownloadsIndicator />);

		expect(view.getByRole("link", { name: DOWNLOADS_IN_PROGRESS }).getAttribute("href")).toBe("/downloads");
		expect(downloadsEnabled).not.toBe(false);
	});
});
