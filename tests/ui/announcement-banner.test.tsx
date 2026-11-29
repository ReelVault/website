import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { Announcement, BootstrapResponse } from "@reelvault/sdk";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { bootstrapFixture } from "../bootstrap-fixture";
import { ensureDom, unregisterDom } from "./register-dom";

/** The banner is a server fact from bootstrap; only dismissal is local. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

function MockLink({ to, children, ...props }: { to: string; children: ReactNode }) {
	return (
		<a href={to} {...props}>
			{children}
		</a>
	);
}

let currentViewer: BootstrapResponse | null = null;

// Other UI tests mock these modules too; re-installing them before each test
// keeps this file's viewer and Link isolated from those partial mocks.
async function installMocks() {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({ ...router, Link: MockLink }));

	const viewerHooks = await import("@/client/hooks/use-viewer");
	await mock.module("@/client/hooks/use-viewer", () => ({
		...viewerHooks,
		useViewer: () => ({ viewer: currentViewer, hasPermission: () => false }),
	}));
}

await installMocks();
const { AnnouncementBanner } = await import("@/components/announcement-banner");

function announcement(overrides: Partial<Announcement> = {}): Announcement {
	return {
		id: "announcement-1",
		title: "Scheduled maintenance",
		message: "The server will be unavailable between 02:00 and 03:00.",
		level: "info",
		active: true,
		updatedAt: "2026-11-29T00:00:00.000Z",
		...overrides,
	};
}

function renderBanner(value: Announcement | null) {
	currentViewer = bootstrapFixture({ announcement: value });

	return render(<AnnouncementBanner />);
}

beforeEach(async () => {
	await installMocks();
	localStorage.clear();
});

afterEach(() => {
	cleanup();
});

afterAll(() => {
	unregisterDom();
});

describe("AnnouncementBanner", () => {
	test("renders the active announcement from bootstrap with its title and message", () => {
		const view = renderBanner(announcement());

		expect(view.getByText("Scheduled maintenance")).not.toBeNull();
		expect(view.getByText("The server will be unavailable between 02:00 and 03:00.")).not.toBeNull();
		expect(view.container.querySelector("[data-announcement-banner]")).not.toBeNull();
	});

	test("renders nothing when bootstrap carries no announcement", () => {
		const view = renderBanner(null);

		expect(view.container.querySelector("[data-announcement-banner]")).toBeNull();
		expect(view.queryByText("Scheduled maintenance")).toBeNull();
	});

	test("closing hides the banner and the same revision stays hidden across mounts", () => {
		const view = renderBanner(announcement());
		fireEvent.click(view.getByRole("button", { name: "Dismiss announcement" }));

		expect(view.queryByText("Scheduled maintenance")).toBeNull();
		expect(localStorage.getItem("reelvault:announcement:dismissed")).toBe("announcement-1:2026-11-29T00:00:00.000Z");

		const remounted = renderBanner(announcement());
		expect(remounted.container.querySelector("[data-announcement-banner]")).toBeNull();
	});

	test("an edited revision of the same id shows the banner again", () => {
		const first = renderBanner(announcement());
		fireEvent.click(first.getByRole("button", { name: "Dismiss announcement" }));
		expect(first.queryByText("Scheduled maintenance")).toBeNull();
		cleanup();

		const edited = renderBanner(announcement({ title: "New schedule", updatedAt: "2026-11-30T00:00:00.000Z" }));
		expect(edited.getByText("New schedule")).not.toBeNull();
	});

	test("a new announcement id shows the banner again", () => {
		const first = renderBanner(announcement());
		fireEvent.click(first.getByRole("button", { name: "Dismiss announcement" }));
		expect(first.queryByText("Scheduled maintenance")).toBeNull();
		cleanup();

		const next = renderBanner(announcement({ id: "announcement-2", title: "Network upgrade" }));
		expect(next.getByText("Network upgrade")).not.toBeNull();
		expect(localStorage.getItem("reelvault:announcement:dismissed")).toBe("announcement-1:2026-11-29T00:00:00.000Z");
	});

	test("level drives the styling class and the accessible label", () => {
		const view = renderBanner(announcement({ level: "warning" }));

		const banner = view.container.querySelector("[data-announcement-banner]");
		expect(banner?.getAttribute("data-level")).toBe("warning");
		expect(banner?.className).toContain("bg-warning");
		expect(view.getByText("Warning")).not.toBeNull();
	});

	test("unsafe link schemes are not rendered as links", () => {
		for (const link of [["javascript", "alert(1)"].join(":"), "data:text/html,<script>alert(1)</script>"]) {
			localStorage.clear();
			const view = renderBanner(announcement({ link }));

			expect(view.getByText("Scheduled maintenance")).not.toBeNull();
			expect(view.container.querySelector("a")).toBeNull();
			cleanup();
		}
	});

	test("internal links stay in the app and external links open safely in a new tab", () => {
		const internal = renderBanner(announcement({ link: "http://localhost/dashboard" }));
		const internalLink = internal.container.querySelector("a");
		expect(internalLink?.getAttribute("href")).toBe("/dashboard");
		expect(internalLink?.getAttribute("target")).toBeNull();
		cleanup();

		const rootRelative = renderBanner(announcement({ link: "/admin/settings?tab=announcement" }));
		const rootLink = rootRelative.container.querySelector("a");
		expect(rootLink?.getAttribute("href")).toBe("/admin/settings?tab=announcement");
		expect(rootLink?.getAttribute("target")).toBeNull();
		cleanup();

		const external = renderBanner(announcement({ link: "https://example.com/status" }));
		const externalLink = external.container.querySelector("a");
		expect(externalLink?.getAttribute("href")).toBe("https://example.com/status");
		expect(externalLink?.getAttribute("target")).toBe("_blank");
		expect(externalLink?.getAttribute("rel")).toBe("noopener noreferrer");
	});
});
