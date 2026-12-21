import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The settings page reads the one-time rollback reset notice and acknowledges it with DELETE. */

ensureDom();

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useAdminSettingsResetNotice } = await import("@/client/hooks/use-admin-settings-reset-notice");

const originalFetch = globalThis.fetch;
const requests: Array<{ method: string; url: string }> = [];
let getStatus = 200;
const NOTICE_BODY = {
	resetKeys: ["system.database.backupUploadMaxBytes", "future.unknown"],
	detectedAt: "2026-01-01T12:00:00.000Z",
};
let getBody: unknown = NOTICE_BODY;

function requestUrl(input: RequestInfo | URL): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

globalThis.fetch = mock((input: RequestInfo | URL, init?: RequestInit) => {
	const url = requestUrl(input);
	const method = init?.method ?? "GET";
	requests.push({ method, url });
	if (method === "DELETE") {
		return Promise.resolve(
			new Response(JSON.stringify({ success: true }), { status: 200, headers: { "content-type": "application/json" } }),
		);
	}

	return Promise.resolve(
		new Response(JSON.stringify(getBody), {
			status: getStatus,
			headers: { "content-type": "application/json" },
		}),
	);
}) as unknown as typeof fetch;

afterEach(() => {
	cleanup();
	requests.length = 0;
	getStatus = 200;
	getBody = NOTICE_BODY;
});

registerDomSuite(() => {
	globalThis.fetch = originalFetch;
	mock.restore();
});

function wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return createElement(QueryClientProvider, { client }, children);
}

describe("useAdminSettingsResetNotice", () => {
	test("treats a missing notice as no notice", async () => {
		getStatus = 404;
		getBody = { code: "entity.not_found" };
		const { result } = renderHook(() => useAdminSettingsResetNotice(), { wrapper });

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.notice).toBeNull();
	});

	test("lists reset keys and clears the notice after DELETE acknowledgement", async () => {
		const { result } = renderHook(() => useAdminSettingsResetNotice(), { wrapper });

		await waitFor(() => expect(result.current.notice?.resetKeys).toEqual(["system.database.backupUploadMaxBytes", "future.unknown"]));

		await act(async () => {
			await result.current.acknowledge();
		});

		await waitFor(() => expect(result.current.notice).toBeNull());
		expect(requests.map((request) => [request.method, request.url])).toEqual([
			["GET", "http://localhost:3030/v1/admin/settings/reset-notice"],
			["DELETE", "http://localhost:3030/v1/admin/settings/reset-notice"],
		]);
	});
});
