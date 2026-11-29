import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { BootstrapResponse } from "@reelvault/sdk";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { bootstrapFixture } from "../bootstrap-fixture";
import { ensureDom, unregisterDom } from "./register-dom";

/** The dialog is gated on a version change and dismissed once per release. */

ensureDom();
overwriteGetLocale(() => "en");

const FILTER_HIGHLIGHT = /Library filters now use server-counted/;
const GROUP_HIGHLIGHT = /Group by decade or genre/;

function MockLink({ to, hash, children, ...props }: { to: string; hash?: string; children: ReactNode }) {
	return (
		<a href={`${to}${hash ? `#${hash}` : ""}`} {...props}>
			{children}
		</a>
	);
}

let viewer: BootstrapResponse;

async function installMocks() {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({ ...router, Link: MockLink }));
	const viewerModule = await import("@/client/hooks/use-viewer");
	await mock.module("@/client/hooks/use-viewer", () => ({ ...viewerModule, useViewer: () => ({ viewer }) }));
}

await installMocks();

const { WhatsNewDialog } = await import("@/components/whats-new-dialog");
const { APP_VERSION, shouldShowWhatsNew, whatsNewReleaseKey } = await import("@/utils/whats-new");

const SEEN_KEY = "reelvault:web:whats-new:seen";
const keyFor = (server: string) => whatsNewReleaseKey(APP_VERSION, server);

function renderDialog(serverVersion = "1.4.0") {
	viewer = bootstrapFixture({ server: { ...bootstrapFixture().server, version: serverVersion } });

	return render(<WhatsNewDialog />);
}

beforeEach(async () => {
	await installMocks();
	localStorage.clear();
});

afterEach(() => cleanup());

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("what's new version gate", () => {
	test("a first visit records the release without interrupting onboarding", () => {
		const view = renderDialog();

		expect(view.baseElement.textContent).not.toContain("What's new in 1.4.0");
		expect(localStorage.getItem(SEEN_KEY)).toBe(keyFor("1.4.0"));
	});

	test("an older seen release shows the dialog and its highlights", () => {
		localStorage.setItem(SEEN_KEY, `${APP_VERSION}:1.3.9`);
		const view = renderDialog();

		expect(within(view.baseElement).getByText("What's new in 1.4.0")).not.toBeNull();
		expect(within(view.baseElement).getByText(FILTER_HIGHLIGHT)).not.toBeNull();
		expect(within(view.baseElement).getByText(GROUP_HIGHLIGHT)).not.toBeNull();
	});

	test("dismissal is per version and survives a remount", () => {
		localStorage.setItem(SEEN_KEY, `${APP_VERSION}:1.3.9`);
		const view = renderDialog();
		fireEvent.click(within(view.baseElement).getByRole("button", { name: "Got it" }));

		expect(localStorage.getItem(SEEN_KEY)).toBe(keyFor("1.4.0"));
		cleanup();

		const remounted = renderDialog();
		expect(remounted.baseElement.textContent).not.toContain("What's new in 1.4.0");
	});

	test("a server upgrade after dismissal shows the dialog again", () => {
		localStorage.setItem(SEEN_KEY, keyFor("1.4.0"));
		const view = renderDialog("1.5.0");

		expect(within(view.baseElement).getByText("What's new in 1.4.0")).not.toBeNull();
	});

	test("links open the relevant settings and downloads", () => {
		localStorage.setItem(SEEN_KEY, `${APP_VERSION}:1.3.9`);
		const view = renderDialog();
		const links = [...view.baseElement.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href"));

		expect(links).toEqual(["/settings#settings-view", "/settings#settings-notifications", "/settings#settings-player", "/downloads"]);
		fireEvent.click(within(view.baseElement).getByRole("link", { name: "View settings" }));
		expect(localStorage.getItem(SEEN_KEY)).toBe(keyFor("1.4.0"));
	});

	test("the gate ignores a first visit but shows a changed release", () => {
		expect(shouldShowWhatsNew("1.4.0", null)).toBe(false);
		expect(shouldShowWhatsNew("1.4.0", "1.3.9")).toBe(true);
		expect(shouldShowWhatsNew("1.4.0", "1.4.0")).toBe(false);
	});
});
