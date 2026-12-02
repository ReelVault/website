import { afterEach, describe, expect, test } from "bun:test";
import { resolveApiAssetUrl } from "@/client/client";
import { buildImageUrl } from "@/components/ui/api-image-url";

const ENV_KEY = "VITE_REELVAULT_API_URL";
const originalEnv: string | undefined = Reflect.get(import.meta.env, ENV_KEY);

function setApiEnv(value: string | undefined): void {
	if (value === undefined) Reflect.deleteProperty(import.meta.env, ENV_KEY);
	else Reflect.set(import.meta.env, ENV_KEY, value);
}

afterEach(() => setApiEnv(originalEnv));

describe("resolveApiAssetUrl", () => {
	test("keeps an absolute base's path prefix", () => {
		setApiEnv("https://tv.example/api/");

		expect(resolveApiAssetUrl("/v1/images/abc")).toBe("https://tv.example/api/v1/images/abc");
	});

	test("a base without a path resolves as before", () => {
		setApiEnv("https://tv.example:3030");

		expect(resolveApiAssetUrl("/v1/images/abc")).toBe("https://tv.example:3030/v1/images/abc");
	});

	test("absolute and protocol-relative URLs pass through untouched", () => {
		setApiEnv("https://tv.example/api");

		expect(resolveApiAssetUrl("https://cdn.example/avatar.png")).toBe("https://cdn.example/avatar.png");
		expect(resolveApiAssetUrl("//cdn.example/avatar.png")).toBe("//cdn.example/avatar.png");
		expect(resolveApiAssetUrl("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
		expect(resolveApiAssetUrl(undefined)).toBeUndefined();
	});

	test("an empty base falls back to the default origin", () => {
		setApiEnv("");

		expect(resolveApiAssetUrl("/v1/images/abc")).toBe("http://localhost:3030/v1/images/abc");
	});

	test("an invalid base keeps the original path instead of throwing", () => {
		setApiEnv("/api");

		expect(resolveApiAssetUrl("/v1/images/abc")).toBe("/v1/images/abc");
	});
});

describe("buildImageUrl", () => {
	test("keeps an absolute base's path prefix", () => {
		setApiEnv("https://tv.example/api/");
		const result = buildImageUrl("abc", { width: 300 });
		const url = new URL(result ?? "");

		expect(url.origin).toBe("https://tv.example");
		expect(url.pathname).toBe("/api/v1/images/abc");
		expect(url.searchParams.get("width")).toBe("384");
	});

	test("a base without a path resolves as before", () => {
		setApiEnv("https://tv.example:3030");

		expect(buildImageUrl("abc")).toBe("https://tv.example:3030/v1/images/abc");
	});

	test("an empty base falls back to the default origin", () => {
		setApiEnv("");

		expect(buildImageUrl("abc")).toBe("http://localhost:3030/v1/images/abc");
	});

	test("an invalid base falls back to the page origin", () => {
		setApiEnv("/api");

		expect(buildImageUrl("abc")).toBe("http://localhost/v1/images/abc");
	});
});
