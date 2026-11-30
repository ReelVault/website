import { afterEach, describe, expect, test } from "bun:test";
import { getReelVaultApiUrl, normalizeApiBaseUrl, reelvault } from "@/client/client";

const ENV_KEY = "VITE_REELVAULT_API_URL";
const ABSOLUTE_URL_ERROR = /VITE_REELVAULT_API_URL must be an absolute URL/;
const originalEnv: string | undefined = Reflect.get(import.meta.env, ENV_KEY);

function setApiEnv(value: string | undefined): void {
	if (value === undefined) Reflect.deleteProperty(import.meta.env, ENV_KEY);
	else Reflect.set(import.meta.env, ENV_KEY, value);
}

function urlOf(input: RequestInfo | URL): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

afterEach(() => setApiEnv(originalEnv));

describe("normalizeApiBaseUrl", () => {
	test("keeps a path prefix and drops a trailing slash", () => {
		expect(normalizeApiBaseUrl("https://tv.example/api")).toBe("https://tv.example/api");
		expect(normalizeApiBaseUrl("https://tv.example/api/")).toBe("https://tv.example/api");
		expect(normalizeApiBaseUrl("http://localhost:3030/")).toBe("http://localhost:3030");
	});

	test("rejects a relative base with a clear error", () => {
		expect(() => normalizeApiBaseUrl("/api")).toThrow(ABSOLUTE_URL_ERROR);
		expect(() => normalizeApiBaseUrl("tv.example")).toThrow(ABSOLUTE_URL_ERROR);
	});
});

describe("getReelVaultApiUrl", () => {
	test("uses the default origin when no base is configured", () => {
		setApiEnv(undefined);
		expect(getReelVaultApiUrl()).toBe("http://localhost:3030");
	});

	test("rejects a configured relative base instead of returning it", () => {
		setApiEnv("/api");
		expect(() => getReelVaultApiUrl()).toThrow(ABSOLUTE_URL_ERROR);
	});

	test("an absolute base with /api prefix stays in SDK request URLs", async () => {
		setApiEnv("https://tv.example/api/");
		const originalFetch = globalThis.fetch;
		const urls: string[] = [];

		globalThis.fetch = Object.assign(
			(input: RequestInfo | URL) => {
				urls.push(urlOf(input));

				return Promise.resolve(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
			},
			{ preconnect: originalFetch.preconnect },
		);

		try {
			expect(getReelVaultApiUrl()).toBe("https://tv.example/api");
			await reelvault.me.updatePlaybackProgress("file-42", { position: 12 });
			expect(urls[0]).toBe("https://tv.example/api/v1/me/media-files/file-42/playback-progress");
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});
