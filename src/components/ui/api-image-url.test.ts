import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { ReelVaultValidationError } from "@reelvault/sdk/client";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import { apiImageLoader, buildImageSrcSet, buildImageUrl } from "./api-image-url";

/** Image URLs come from the SDK path helper; display params stay local and invalid ids refuse. */

beforeAll(() => {
	ensureDom();
	Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 1 });
});

afterAll(() => {
	unregisterDom();
});

describe("buildImageUrl", () => {
	test("keeps the encoded path for a valid id and appends only display and cache params", () => {
		const url = new URL(buildImageUrl("a/b?c#d", { width: 384, height: 640, quality: 85, cacheKey: "v2" }) ?? "");

		expect(url.pathname).toBe("/v1/images/a%2Fb%3Fc%23d");
		expect([...url.searchParams.keys()]).toEqual(["v", "width", "w", "height", "quality", "q"]);
		expect(url.searchParams.get("width")).toBe("384");
		expect(url.searchParams.get("w")).toBe("384");
		expect(url.searchParams.get("height")).toBe("640");
		expect(url.searchParams.get("quality")).toBe("85");
		expect(url.searchParams.get("q")).toBe("85");
		expect(url.searchParams.get("v")).toBe("v2");
	});

	test("returns null for an absent id", () => {
		expect(buildImageUrl(null)).toBeNull();
		expect(buildImageUrl("")).toBeNull();
	});

	test("refuses invalid ids instead of building a path", () => {
		expect(() => buildImageUrl("..")).toThrow(ReelVaultValidationError);
		expect(() => buildImageUrl(".")).toThrow(ReelVaultValidationError);
		expect(() => buildImageUrl("%2e%2e")).toThrow(ReelVaultValidationError);
		expect(() => buildImageUrl("\uD800")).toThrow(ReelVaultValidationError);
	});
});

describe("buildImageSrcSet", () => {
	test("builds every candidate from the SDK path with the local cache key", () => {
		const srcset = buildImageSrcSet("abc", "v2", false, 384) ?? "";
		const candidates = srcset.split(", ").map((candidate) => {
			const [url, descriptor] = candidate.split(" ");
			return { descriptor, url: new URL(url ?? "") };
		});

		expect(candidates.map((candidate) => candidate.descriptor)).toEqual(["1x", "2x"]);
		for (const candidate of candidates) {
			expect(candidate.url.pathname).toBe("/v1/images/abc");
			expect(candidate.url.searchParams.get("v")).toBe("v2");
			expect(candidate.url.searchParams.get("quality")).toBe("85");
		}
	});

	test("refuses an invalid id instead of building candidates", () => {
		expect(() => buildImageSrcSet("..", null, false, 384)).toThrow(ReelVaultValidationError);
	});
});

describe("apiImageLoader", () => {
	test("adds the display params to an image URL and leaves other URLs untouched", () => {
		const sized = new URL(apiImageLoader({ src: "http://localhost:3030/v1/images/abc?width=100&w=100", width: 384, quality: 80 }));

		expect(sized.pathname).toBe("/v1/images/abc");
		expect(sized.searchParams.get("width")).toBe("384");
		expect(sized.searchParams.get("w")).toBe("384");
		expect(sized.searchParams.get("quality")).toBe("80");
		expect(sized.searchParams.get("q")).toBe("80");
		expect(apiImageLoader({ src: "https://cdn.example/avatar.png", width: 384, quality: 80 })).toBe("https://cdn.example/avatar.png");
	});
});
