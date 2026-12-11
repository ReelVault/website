import { afterEach, describe, expect, test } from "bun:test";
import { getReelVaultApiUrl, normalizeApiBaseUrl, reelvault, resolveApiAssetUrl, withPlaybackProgressKeepalive } from "@/client/client";
import { buildImageUrl } from "@/components/ui/api-image-url";

const PROGRESS_URL = "https://api.example.com/v1/me/media-files/42/playback-progress";
const ABSOLUTE_URL_ERROR = /VITE_REELVAULT_API_URL must be an absolute URL/;

function urlOf(input: RequestInfo | URL): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

describe("withPlaybackProgressKeepalive", () => {
	test("sets keepalive on a progress PUT", () => {
		const options: RequestInit = { method: "PUT", body: '{"position":12}' };

		const result = withPlaybackProgressKeepalive(PROGRESS_URL, options);

		expect(result.url).toBe(PROGRESS_URL);
		expect(result.options.keepalive).toBe(true);
		expect(result.options.method).toBe("PUT");
		expect(result.options.body).toBe('{"position":12}');
	});

	test("sets keepalive on a relative progress URL", () => {
		const result = withPlaybackProgressKeepalive("/v1/me/media-files/42/playback-progress", { method: "PUT" });

		expect(result.options.keepalive).toBe(true);
	});

	test("sets keepalive without a /v1 prefix", () => {
		const result = withPlaybackProgressKeepalive("http://localhost:3030/me/media-files/42/playback-progress", {
			method: "PUT",
		});

		expect(result.options.keepalive).toBe(true);
	});

	test("matches the method case-insensitively", () => {
		const result = withPlaybackProgressKeepalive(PROGRESS_URL, { method: "put" });

		expect(result.options.keepalive).toBe(true);
	});

	test("leaves a GET to the same URL untouched", () => {
		const options: RequestInit = { method: "GET", headers: { "x-test": "1" } };

		const result = withPlaybackProgressKeepalive(PROGRESS_URL, options);

		expect(result.url).toBe(PROGRESS_URL);
		expect(result.options.keepalive).toBeUndefined();
		expect(result.options.method).toBe("GET");
		expect(result.options.headers).toEqual({ "x-test": "1" });
	});

	test("leaves a PUT to another path untouched", () => {
		const result = withPlaybackProgressKeepalive("https://api.example.com/v1/me/media-files/42/stream-prefs", {
			method: "PUT",
		});

		expect(result.options.keepalive).toBeUndefined();
	});

	test("does not match a progress path outside media files", () => {
		const result = withPlaybackProgressKeepalive("https://api.example.com/v1/media-files/42/playback-progress", {
			method: "PUT",
		});

		expect(result.options.keepalive).toBeUndefined();
	});

	test("does not mutate the original options", () => {
		const options: RequestInit = { method: "PUT", headers: { "x-test": "1" } };

		const result = withPlaybackProgressKeepalive(PROGRESS_URL, options);

		expect(options).toEqual({ method: "PUT", headers: { "x-test": "1" } });
		expect(options.keepalive).toBeUndefined();
		expect(result.options).not.toBe(options);
		expect(result.options.headers).toBe(options.headers);
	});
});

describe("ReelVaultClient wiring", () => {
	test("the exported client sends progress writes with keepalive, but not other writes", async () => {
		const originalFetch = globalThis.fetch;
		const calls: Array<{ url: string; init: RequestInit | undefined }> = [];

		globalThis.fetch = Object.assign(
			(input: RequestInfo | URL, init?: RequestInit) => {
				let url: string;
				if (typeof input === "string") url = input;
				else if (input instanceof URL) url = input.href;
				else url = input.url;
				calls.push({ url, init });

				return Promise.resolve(
					new Response(JSON.stringify({ success: true, updated: 1 }), {
						status: 200,
						headers: { "content-type": "application/json" },
					}),
				);
			},
			{ preconnect: originalFetch.preconnect },
		);

		try {
			await reelvault.me.updatePlaybackProgress("file-42", { position: 90 });
			await reelvault.me.setWatchStateBulk({ mediaFileIds: ["file-1"], watched: true });

			expect(calls).toHaveLength(2);
			expect(calls[0]?.url.endsWith("/v1/me/media-files/file-42/playback-progress")).toBe(true);
			expect(calls[0]?.init?.method).toBe("PUT");
			expect(calls[0]?.init?.keepalive).toBe(true);
			expect(calls[1]?.url.endsWith("/v1/me/watch-state/bulk")).toBe(true);
			expect(calls[1]?.init?.method).toBe("POST");
			expect(calls[1]?.init?.keepalive).toBeUndefined();
		} finally {
			globalThis.fetch = originalFetch;
		}
	});

	test("sets keepalive on a session release", () => {
		const url = "https://api.example.com/v1/playback-sessions/3f2a9c10";

		expect(withPlaybackProgressKeepalive(url, { method: "DELETE" }).options.keepalive).toBe(true);
	});

	test("leaves the close-all release and other requests alone", () => {
		const closeAll = withPlaybackProgressKeepalive("https://api.example.com/v1/me/playback-sessions/bulk-delete", { method: "POST" });
		const other = withPlaybackProgressKeepalive("https://api.example.com/v1/watchlist/42", { method: "DELETE" });

		expect(closeAll.options.keepalive).toBeUndefined();
		expect(other.options.keepalive).toBeUndefined();
	});
});

describe("api-asset-url", () => {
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
});

describe("api-base-url", () => {
	const ENV_KEY = "VITE_REELVAULT_API_URL";
	const originalEnv: string | undefined = Reflect.get(import.meta.env, ENV_KEY);

	function setApiEnv(value: string | undefined): void {
		if (value === undefined) Reflect.deleteProperty(import.meta.env, ENV_KEY);
		else Reflect.set(import.meta.env, ENV_KEY, value);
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
});
