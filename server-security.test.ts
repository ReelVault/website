import { describe, expect, test } from "bun:test";
import { devSecurityHeaders, forwardedProtoFor, withSpaSecurityHeaders } from "./server-security";

function directive(policy: string, name: string): string | undefined {
	return policy
		.split(";")
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${name} `))
		?.slice(name.length + 1);
}

describe("standalone server security headers", () => {
	test("adds the SPA CSP and hardening headers to a static response", () => {
		const response = withSpaSecurityHeaders(
			new Request("http://localhost:3000/"),
			new Response("<html></html>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }),
			"http",
		);

		const policy = response.headers.get("Content-Security-Policy") ?? "";
		expect(directive(policy, "default-src")).toBe("'self'");
		expect(directive(policy, "script-src")).toBe("'self' https://www.gstatic.com");
		expect(directive(policy, "frame-ancestors")).toBe("'none'");
		expect(directive(policy, "object-src")).toBe("'none'");
		expect(directive(policy, "base-uri")).toBe("'self'");
		expect(directive(policy, "form-action")).toBe("'self'");
		expect(directive(policy, "worker-src")).toBe("'self' blob:");
		expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(response.headers.get("X-Frame-Options")).toBe("DENY");
		expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
		expect(response.headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
		expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
	});

	test("adds HSTS only when the request arrived over https behind a proxy", () => {
		const plain = withSpaSecurityHeaders(new Request("http://localhost:3000/"), new Response("ok"), "http");
		expect(plain.headers.get("Strict-Transport-Security")).toBeNull();

		const proxied = withSpaSecurityHeaders(
			new Request("http://localhost:3000/", { headers: { "X-Forwarded-Proto": "https" } }),
			new Response("ok"),
			"http",
		);
		expect(proxied.headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
	});

	test("keeps security headers on 304 responses", () => {
		const response = withSpaSecurityHeaders(
			new Request("http://localhost:3000/assets/app.js"),
			new Response(null, { status: 304, headers: { ETag: 'W/"1"' } }),
			"http",
		);

		expect(response.status).toBe(304);
		expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
	});
});

describe("forwarded protocol", () => {
	test("preserves an X-Forwarded-Proto set by an outer TLS proxy", () => {
		const request = new Request("http://internal/v1/server", { headers: { "X-Forwarded-Proto": "https" } });

		expect(forwardedProtoFor(request, "http")).toBe("https");
	});

	test("falls back to this server's scheme when no proxy header is present", () => {
		expect(forwardedProtoFor(new Request("http://localhost:3000/"), "http")).toBe("http");
		expect(forwardedProtoFor(new Request("http://localhost:3000/", { headers: { "X-Forwarded-Proto": "  " } }), "http")).toBe("http");
	});
});

describe("vite dev CSP", () => {
	test("allows the dev API origin and Vite HMR while keeping scripts off external hosts", () => {
		const headers = devSecurityHeaders("http://localhost:3030");
		const policy = headers["Content-Security-Policy"] ?? "";

		expect(directive(policy, "script-src")).toBe("'self' 'unsafe-inline'");
		expect(directive(policy, "connect-src")).toBe("'self' ws: wss: http://localhost:3030");
		expect(directive(policy, "img-src")).toContain("http://localhost:3030");
		expect(directive(policy, "frame-ancestors")).toBe("'none'");
		expect(directive(policy, "object-src")).toBe("'none'");
		expect(headers["X-Content-Type-Options"]).toBe("nosniff");
		expect(headers["Referrer-Policy"]).toBe("no-referrer");
	});
});
