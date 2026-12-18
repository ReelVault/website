import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import type { Announcement } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The banner is a server fact from bootstrap; only dismissal is local. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

let currentAnnouncement: Announcement | null = null;

// Other UI tests mock these modules too; re-installing them before each test
// keeps this file's announcement and Link isolated from those partial mocks.
async function installMocks() {
	await mockRouter();

	const viewerHooks = await import("@/client/hooks/use-viewer");
	await mock.module("@/client/hooks/use-viewer", () => ({
		...viewerHooks,
		useAnnouncement: () => ({ data: currentAnnouncement }),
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
	currentAnnouncement = value;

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

/**
 * Readability guard: the banner paints a 10-15% tint of the level color behind
 * its text, so the text sits on a surface barely darker/lighter than the page.
 * The `*-foreground` tokens are built for saturated backgrounds and measured
 * 1.07-1.25:1 here; the regular foreground must stay at WCAG AA (4.5:1) for the
 * small banner text in both themes. Token values are read from the real
 * stylesheet so a token edit cannot silently regress it.
 */

type Oklch = [number, number, number];
type Rgb = [number, number, number];

const GLOBALS_CSS = readFileSync(new URL("../styles/globals.css", import.meta.url), "utf8");

function cssBlock(selector: string): string {
	const match = new RegExp(`^${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`, "m").exec(GLOBALS_CSS);
	if (!match?.[1]) throw new Error(`missing ${selector} block in globals.css`);

	return match[1];
}

const OKLCH_TOKEN_PATTERN = /--([\w-]+):\s*oklch\(([^)]+)\)/g;
const BACKGROUND_CLASS_PATTERN = /bg-([a-z-]+)\/(\d+)/;
const TEXT_CLASS_PATTERN = /text-([a-z-]+)/;
const WHITESPACE_PATTERN = /\s+/;

function parseOklchTokens(block: string): Map<string, Oklch> {
	const tokens = new Map<string, Oklch>();
	for (const match of block.matchAll(OKLCH_TOKEN_PATTERN)) {
		const [lightness, chroma, hue] = (match[2] ?? "").trim().split(WHITESPACE_PATTERN).map(Number);
		if (lightness !== undefined && chroma !== undefined && hue !== undefined) tokens.set(match[1] ?? "", [lightness, chroma, hue]);
	}

	return tokens;
}

/** Light tokens with the `.dark` overrides applied on top. */
const THEMES: Record<"light" | "dark", Map<string, Oklch>> = {
	light: parseOklchTokens(cssBlock(":root")),
	dark: new Map([...parseOklchTokens(cssBlock(":root")), ...parseOklchTokens(cssBlock(".dark"))]),
};

function token(tokens: Map<string, Oklch>, name: string): Oklch {
	const value = tokens.get(name);
	if (!value) throw new Error(`missing --${name}`);

	return value;
}

const clampChannel = (channel: number) => Math.min(1, Math.max(0, channel));
const linearizeChannel = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);

function oklchToSrgb([lightness, chroma, hue]: Oklch): Rgb {
	const radians = (hue * Math.PI) / 180;
	const a = chroma * Math.cos(radians);
	const b = chroma * Math.sin(radians);
	const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

	return [
		clampChannel(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
		clampChannel(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
		clampChannel(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
	];
}

function relativeLuminance([red, green, blue]: Rgb): number {
	return 0.2126 * linearizeChannel(red) + 0.7152 * linearizeChannel(green) + 0.0722 * linearizeChannel(blue);
}

function contrastRatio(first: Rgb, second: Rgb): number {
	const high = Math.max(relativeLuminance(first), relativeLuminance(second));
	const low = Math.min(relativeLuminance(first), relativeLuminance(second));

	return (high + 0.05) / (low + 0.05);
}

/** Alpha compositing in sRGB, the way the browser paints the translucent tint. */
function compositeOver(foreground: Rgb, background: Rgb, alpha: number): Rgb {
	return [
		foreground[0] * alpha + background[0] * (1 - alpha),
		foreground[1] * alpha + background[1] * (1 - alpha),
		foreground[2] * alpha + background[2] * (1 - alpha),
	];
}

function levelClasses(level: Announcement["level"]) {
	const view = renderBanner(announcement({ level }));
	const className = view.container.querySelector("[data-announcement-banner]")?.className ?? "";
	const background = BACKGROUND_CLASS_PATTERN.exec(className);
	const text = TEXT_CLASS_PATTERN.exec(className);
	if (!(background?.[1] && background[2] && text?.[1])) throw new Error(`no level color pair in "${className}"`);

	return { alpha: Number(background[2]) / 100, background: background[1], text: text[1] };
}

describe("AnnouncementBanner readability", () => {
	for (const level of ["info", "warning", "critical"] as const) {
		for (const theme of ["light", "dark"] as const) {
			test(`${level} text reaches WCAG AA on its tint in the ${theme} theme`, () => {
				const classes = levelClasses(level);
				const tokens = THEMES[theme];
				const tint = compositeOver(oklchToSrgb(token(tokens, classes.background)), oklchToSrgb(token(tokens, "background")), classes.alpha);

				expect(contrastRatio(oklchToSrgb(token(tokens, classes.text)), tint)).toBeGreaterThanOrEqual(4.5);
			});
		}
	}
});
