import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Stopping one live stream reports a failed stop through the same translated
 * title as the bulk stop — never the SDK's HTTP error message.
 */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const failure = new Error("HTTP 403: Forbidden (POST https://example.test/v1/admin/live-activity/session-1/terminate)");
await mockClientResource({
	admin: {
		users: {
			terminateLiveStream: () => Promise.reject(failure),
		},
	},
});

const { act, cleanup, renderHook } = await import("@testing-library/react");
const { useTerminateLiveStream } = await import("@/client/hooks/use-admin-live-activity");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
	toastErrors.length = 0;
});

afterEach(() => {
	cleanup();
	queryClient.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("single live stream stop failure", () => {
	test("uses the translated stop error title instead of interpolating error.message", async () => {
		const { result } = renderHook(() => useTerminateLiveStream(), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ sessionId: "session-1" }).catch(() => null);
		});

		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.admin_session_stop_error());
		expect(toastErrors[0]?.message).not.toContain("HTTP 403");
		expect(toastErrors[0]?.error).toBe(failure);
	});
});
