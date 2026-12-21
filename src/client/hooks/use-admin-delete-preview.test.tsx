import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Delete confirmations request the server's dryRun impact before enabling the destructive action. */

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useAdminDeleteProfilePreview, useAdminDeleteUserPreview } = await import("@/client/hooks/use-admin-delete-preview");

const originalFetch = globalThis.fetch;
const requests: Array<{ method: string; url: string }> = [];

function requestUrl(input: RequestInfo | URL): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

globalThis.fetch = mock((input: RequestInfo | URL, init?: RequestInit) => {
	const url = requestUrl(input);
	requests.push({ method: init?.method ?? "GET", url });

	return Promise.resolve(
		new Response(JSON.stringify({ dryRun: true, profiles: 2, sessions: 3, files: 1, pluginRefusals: 0 }), {
			status: 200,
			headers: { "content-type": "application/json" },
		}),
	);
}) as unknown as typeof fetch;

afterEach(() => {
	cleanup();
	requests.length = 0;
});

registerDomSuite(() => {
	globalThis.fetch = originalFetch;
	mock.restore();
});

function wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return createElement(QueryClientProvider, { client }, children);
}

describe("delete preview hooks", () => {
	test("previews account deletion with DELETE dryRun=true and returns the counts", async () => {
		const { result } = renderHook(() => useAdminDeleteUserPreview("user-1"), { wrapper });

		await waitFor(() => expect(result.current.data).toEqual({ dryRun: true, profiles: 2, sessions: 3, files: 1, pluginRefusals: 0 }));
		expect(requests).toEqual([{ method: "DELETE", url: "http://localhost:3030/v1/admin/users/user-1?dryRun=true" }]);
	});

	test("previews profile deletion with its scoped route", async () => {
		const { result } = renderHook(() => useAdminDeleteProfilePreview("user-1", "profile-1"), { wrapper });

		await waitFor(() => expect(result.current.data?.files).toBe(1));
		expect(requests).toEqual([{ method: "DELETE", url: "http://localhost:3030/v1/admin/users/user-1/profiles/profile-1?dryRun=true" }]);
	});

	test("does not request when there is no target", async () => {
		const { result } = renderHook(() => useAdminDeleteUserPreview(null), { wrapper });

		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});
		expect(result.current.data).toBeUndefined();
		expect(requests).toEqual([]);
	});
});
