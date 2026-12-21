import { afterEach, describe, expect, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { MarkdownText } from "./markdown-text";

/**
 * Link hrefs in markdown go through the shared safeExternalHref validator:
 * an absolute http(s) URL stays a link, anything else renders as plain text.
 */

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

describe("MarkdownText link rendering", () => {
	test("an https link stays an anchor opening in a new tab", () => {
		const view = render(<MarkdownText>[release notes](https://example.com/notes)</MarkdownText>);

		const link = view.getByRole("link", { name: "release notes" });
		expect(link.getAttribute("href")).toBe("https://example.com/notes");
		expect(link.getAttribute("target")).toBe("_blank");
		expect(link.getAttribute("rel")).toContain("noreferrer");
	});

	test("a javascript: link renders as plain text without an anchor", () => {
		const view = render(<MarkdownText>[click me](javascript:alert)</MarkdownText>);

		expect(view.queryByRole("link", { name: "click me" })).toBeNull();
		expect(view.container.textContent).toContain("click me");
	});

	test("a protocol-relative link renders as plain text without an anchor", () => {
		const view = render(<MarkdownText>{"[mirror](//example.com/notes)"}</MarkdownText>);

		expect(view.queryByRole("link", { name: "mirror" })).toBeNull();
		expect(view.container.textContent).toContain("mirror");
	});

	test("a relative link renders as plain text without an anchor", () => {
		const view = render(<MarkdownText>[local page](docs/page)</MarkdownText>);

		expect(view.queryByRole("link", { name: "local page" })).toBeNull();
		expect(view.container.textContent).toContain("local page");
	});
});

describe("MarkdownText image rendering", () => {
	test("an external image is not loaded and shows its alt text instead", () => {
		const view = render(<MarkdownText>{"![tracking pixel](https://tracker.example/pixel.png)"}</MarkdownText>);

		expect(view.container.querySelector("img")).toBeNull();
		expect(view.container.textContent).toContain("tracking pixel");
	});

	test("a protocol-relative or data image is not loaded", () => {
		const protocolRelative = render(<MarkdownText>{"![mirror](//tracker.example/pixel.png)"}</MarkdownText>);

		expect(protocolRelative.container.querySelector("img")).toBeNull();
		protocolRelative.unmount();
		const dataImage = render(<MarkdownText>{"![pixel](data:image/gif;base64,AAAA)"}</MarkdownText>);

		expect(dataImage.container.querySelector("img")).toBeNull();
	});

	test("a same-origin app path image renders without a referrer", () => {
		const view = render(<MarkdownText>{"![screenshot](/screenshots/player.png)"}</MarkdownText>);

		const img = view.container.querySelector("img");
		expect(img?.getAttribute("src")).toBe("/screenshots/player.png");
		expect(img?.getAttribute("alt")).toBe("screenshot");
		expect(img?.getAttribute("referrerpolicy")).toBe("no-referrer");
	});
});
