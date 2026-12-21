import { describe, expect, test } from "bun:test";

import { proxyToApi } from "./server-proxy";

describe("standalone API proxy", () => {
	test("forwards the original host, client address and forwarded proto", async () => {
		let seen: Request | undefined;
		const response = await proxyToApi(
			new Request("http://ui.local/v1/me?x=1", { headers: { host: "ui.local", "x-forwarded-for": "10.0.0.2" } }),
			new URL("http://ui.local/v1/me?x=1"),
			"http://127.0.0.1:3030",
			"10.0.0.1",
			{
				fetcher: (input, init) => {
					seen = new Request(input, init);

					return Promise.resolve(new Response("ok"));
				},
			},
		);

		expect(await response.text()).toBe("ok");
		expect(seen?.url).toBe("http://127.0.0.1:3030/v1/me?x=1");
		expect(seen?.headers.get("x-forwarded-host")).toBe("ui.local");
		expect(seen?.headers.get("x-forwarded-for")).toBe("10.0.0.2, 10.0.0.1");
		expect(seen?.headers.get("x-forwarded-proto")).toBe("http");
		expect(seen?.headers.get("accept-encoding")).toBe("identity");
		expect(seen?.headers.get("host")).not.toBe("ui.local");
	});

	test("answers 502 and logs the failure when the upstream API is unreachable", async () => {
		const logged: string[] = [];
		const response = await proxyToApi(
			new Request("http://ui.local/v1/me"),
			new URL("http://ui.local/v1/me"),
			"http://127.0.0.1:3030",
			undefined,
			{
				fetcher: () => Promise.reject(new Error("connect ECONNREFUSED")),
				logError: (message) => logged.push(message),
			},
		);

		expect(response.status).toBe(502);
		expect(await response.text()).toBe("Bad Gateway");
		expect(logged).toHaveLength(1);
		expect(logged[0]).toContain("http://127.0.0.1:3030");
	});

	test("a browser-disconnected request still answers 502 without logging an error", async () => {
		const logged: string[] = [];
		const controller = new AbortController();
		const request = new Request("http://ui.local/v1/me", { signal: controller.signal });
		controller.abort();

		const response = await proxyToApi(request, new URL("http://ui.local/v1/me"), "http://127.0.0.1:3030", undefined, {
			fetcher: () => Promise.reject(new DOMException("aborted", "AbortError")),
			logError: (message) => logged.push(message),
		});

		expect(response.status).toBe(502);
		expect(logged).toEqual([]);
	});
});
