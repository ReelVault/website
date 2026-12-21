import { afterEach, describe, expect, test } from "bun:test";

import { getReelVaultApiUrl } from "@/client/client";

const ENV_KEY = "VITE_REELVAULT_API_URL";
const ABSOLUTE_URL_ERROR = /VITE_REELVAULT_API_URL must be an absolute URL/;
const MIXED_CONTENT_ERROR = /mixed content/i;
const originalEnv: string | undefined = Reflect.get(import.meta.env, ENV_KEY);
const originalWindow = globalThis.window;
const originalDocument = globalThis.document;

interface FakeLocation {
	protocol: string;
	hostname: string;
	origin: string;
}

interface FakeDocument {
	querySelector: () => { content: string } | null;
}

function setApiEnv(value: string | undefined): void {
	if (value === undefined) Reflect.deleteProperty(import.meta.env, ENV_KEY);
	else Reflect.set(import.meta.env, ENV_KEY, value);
}

function stubWindow(location: FakeLocation): FakeLocation {
	globalThis.window = { location } as unknown as Window & typeof globalThis;

	return location;
}

function stubDocument(document: FakeDocument): FakeDocument {
	globalThis.document = document as unknown as Document;

	return document;
}

afterEach(() => {
	setApiEnv(originalEnv);
	globalThis.window = originalWindow;
	globalThis.document = originalDocument;
});

describe("getReelVaultApiUrl memoization", () => {
	test("repeated resolutions with unchanged inputs query the DOM once", () => {
		setApiEnv(undefined);
		stubWindow({ protocol: "https:", hostname: "rv.lan", origin: "https://rv.lan" });
		let querySelectorCalls = 0;
		stubDocument({
			querySelector: () => {
				querySelectorCalls++;

				return null;
			},
		});

		expect(getReelVaultApiUrl()).toBe("https://api.rv.lan");
		expect(getReelVaultApiUrl()).toBe("https://api.rv.lan");
		expect(getReelVaultApiUrl()).toBe("https://api.rv.lan");
		expect(querySelectorCalls).toBe(1);
	});

	test("env, location, and querySelector identity changes recompute the URL", () => {
		setApiEnv(undefined);
		const location = stubWindow({ protocol: "https:", hostname: "rv.lan", origin: "https://rv.lan" });
		let querySelectorCalls = 0;
		const document = stubDocument({
			querySelector: () => {
				querySelectorCalls++;

				return null;
			},
		});

		expect(getReelVaultApiUrl()).toBe("https://api.rv.lan");
		expect(querySelectorCalls).toBe(1);

		setApiEnv("https://tv.example/api/");
		expect(getReelVaultApiUrl()).toBe("https://tv.example/api");
		expect(querySelectorCalls).toBe(2);
		expect(getReelVaultApiUrl()).toBe("https://tv.example/api");
		expect(querySelectorCalls).toBe(2);

		setApiEnv(undefined);
		location.hostname = "localhost";
		location.protocol = "http:";
		location.origin = "http://localhost:5173";
		expect(getReelVaultApiUrl()).toBe("http://localhost:3030");
		expect(querySelectorCalls).toBe(3);

		let sameOriginCalls = 0;
		document.querySelector = () => {
			sameOriginCalls++;

			return { content: "same-origin" };
		};
		location.hostname = "rv.example";
		location.protocol = "https:";
		location.origin = "https://rv.example";
		expect(getReelVaultApiUrl()).toBe("https://rv.example");
		expect(sameOriginCalls).toBe(1);
		expect(querySelectorCalls).toBe(3);
		expect(getReelVaultApiUrl()).toBe("https://rv.example");
		expect(sameOriginCalls).toBe(1);
	});

	test("refuses a non-loopback http API base from an https page as mixed content", () => {
		setApiEnv("http://tv.example/api");
		stubWindow({ protocol: "https:", hostname: "rv.example", origin: "https://rv.example" });
		stubDocument({ querySelector: () => null });

		expect(() => getReelVaultApiUrl()).toThrow(MIXED_CONTENT_ERROR);
		expect(() => getReelVaultApiUrl()).toThrow(MIXED_CONTENT_ERROR);

		// A localhost env base on an https page is upgraded to the api.* origin instead of throwing.
		setApiEnv("http://localhost:3030");
		expect(getReelVaultApiUrl()).toBe("https://api.rv.example");
	});

	test("allows a loopback http API base on an https loopback page (potentially trustworthy origin)", () => {
		stubWindow({ protocol: "https:", hostname: "localhost", origin: "https://localhost:5173" });
		stubDocument({ querySelector: () => null });

		for (const loopback of ["http://localhost:3030", "http://127.0.0.1:3030", "http://[::1]:3030"]) {
			setApiEnv(loopback);
			expect(getReelVaultApiUrl()).toBe(loopback);
		}
	});

	test("a throwing computation is never cached and does not poison later resolutions", () => {
		setApiEnv("/api");
		stubWindow({ protocol: "https:", hostname: "rv.example", origin: "https://rv.example" });
		let querySelectorCalls = 0;
		stubDocument({
			querySelector: () => {
				querySelectorCalls++;

				return null;
			},
		});

		expect(() => getReelVaultApiUrl()).toThrow(ABSOLUTE_URL_ERROR);
		expect(() => getReelVaultApiUrl()).toThrow(ABSOLUTE_URL_ERROR);
		expect(querySelectorCalls).toBe(2);

		setApiEnv("https://tv.example/api");
		expect(getReelVaultApiUrl()).toBe("https://tv.example/api");

		setApiEnv("/api");
		expect(() => getReelVaultApiUrl()).toThrow(ABSOLUTE_URL_ERROR);

		setApiEnv(undefined);
		expect(getReelVaultApiUrl()).toBe("https://api.rv.example");
	});
});
