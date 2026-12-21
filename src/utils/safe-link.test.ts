import { describe, expect, it } from "bun:test";

import { buildSessionExpiredLoginUrl, isExternalHttpLink, isInternalPath, safeExternalHref, safeInternalPath } from "@/utils/safe-link";

/** Inert fixture value: a `javascript:` URL that must be refused, never executed (assembled so href-linting does not flag test data). */
const SCRIPT_URL = ["javascript", "alert(1)"].join(":");

describe("isInternalPath", () => {
	it("accepts root-relative paths with exactly one leading slash", () => {
		expect(isInternalPath("/dashboard")).toBe(true);
		expect(isInternalPath("/")).toBe(true);
		expect(isInternalPath("/player/abc?collection=true#top")).toBe(true);
		expect(isInternalPath("  /history  ")).toBe(true);
	});

	it("refuses external and protocol-relative destinations", () => {
		expect(isInternalPath("https://evil.example/phish")).toBe(false);
		expect(isInternalPath("http://evil.example")).toBe(false);
		expect(isInternalPath("//evil.example")).toBe(false);
		expect(isInternalPath("///evil.example")).toBe(false);
	});

	it("refuses schemes, backslash tricks, whitespace and relative paths", () => {
		expect(isInternalPath(SCRIPT_URL)).toBe(false);
		expect(isInternalPath("data:text/html,hi")).toBe(false);
		expect(isInternalPath("/\\evil.example")).toBe(false);
		expect(isInternalPath("\\evil.example")).toBe(false);
		expect(isInternalPath("/dash board")).toBe(false);
		expect(isInternalPath("/dash\tboard")).toBe(false);
		expect(isInternalPath("dashboard")).toBe(false);
		expect(isInternalPath("")).toBe(false);
		expect(isInternalPath("   ")).toBe(false);
	});
});

describe("isExternalHttpLink", () => {
	it("accepts absolute http(s) URLs", () => {
		expect(isExternalHttpLink("https://example.com/page?x=1")).toBe(true);
		expect(isExternalHttpLink("http://example.com")).toBe(true);
	});

	it("refuses other schemes, protocol-relative and malformed values", () => {
		expect(isExternalHttpLink(SCRIPT_URL)).toBe(false);
		expect(isExternalHttpLink("data:text/html,hi")).toBe(false);
		expect(isExternalHttpLink("//evil.example")).toBe(false);
		expect(isExternalHttpLink("/internal/path")).toBe(false);
		expect(isExternalHttpLink("https://exa mple.com")).toBe(false);
		expect(isExternalHttpLink("not a url")).toBe(false);
		expect(isExternalHttpLink("")).toBe(false);
	});
});

describe("safeInternalPath", () => {
	it("returns the trimmed internal path or undefined", () => {
		expect(safeInternalPath("/admin")).toBe("/admin");
		expect(safeInternalPath("  /admin  ")).toBe("/admin");
		expect(safeInternalPath("https://evil.example")).toBeUndefined();
		expect(safeInternalPath("//evil.example")).toBeUndefined();
		expect(safeInternalPath(undefined)).toBeUndefined();
		expect(safeInternalPath(null)).toBeUndefined();
	});
});

describe("safeExternalHref", () => {
	it("returns the trimmed internal path or absolute http(s) URL", () => {
		expect(safeExternalHref("/v1/subtitles/sub-2/content")).toBe("/v1/subtitles/sub-2/content");
		expect(safeExternalHref("  /history  ")).toBe("/history");
		expect(safeExternalHref("https://example.com/page?x=1")).toBe("https://example.com/page?x=1");
		expect(safeExternalHref("  https://example.com  ")).toBe("https://example.com");
	});

	it("refuses schemes, protocol-relative, backslash and malformed values", () => {
		expect(safeExternalHref(SCRIPT_URL)).toBeUndefined();
		expect(safeExternalHref("data:text/html,hi")).toBeUndefined();
		expect(safeExternalHref("//evil.example")).toBeUndefined();
		expect(safeExternalHref("/\\evil.example")).toBeUndefined();
		expect(safeExternalHref("https://exa mple.com")).toBeUndefined();
		expect(safeExternalHref("relative/path")).toBeUndefined();
		expect(safeExternalHref("")).toBeUndefined();
		expect(safeExternalHref(null)).toBeUndefined();
		expect(safeExternalHref(undefined)).toBeUndefined();
	});
});

describe("buildSessionExpiredLoginUrl", () => {
	it("carries the expired reason and the validated current page", () => {
		expect(buildSessionExpiredLoginUrl("/history?tab=all")).toBe("/auth/login?reason=session_expired&redirect=%2Fhistory%3Ftab%3Dall");
	});

	it("drops a non-internal current path instead of echoing it", () => {
		expect(buildSessionExpiredLoginUrl("https://evil.example")).toBe("/auth/login?reason=session_expired");
		expect(buildSessionExpiredLoginUrl("//evil.example")).toBe("/auth/login?reason=session_expired");
	});
});
