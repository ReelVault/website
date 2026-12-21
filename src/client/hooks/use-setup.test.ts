import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { createElement, type ReactNode } from "react";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** A failed first-run admin creation is reported by the hook itself. */

beforeAll(() => ensureDom());

const failure = new Error("offline");
let rejectCreate = true;
await mockClientResource({
	setup: {
		createAdmin: () => (rejectCreate ? Promise.reject(failure) : Promise.resolve({})),
	},
});

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const { m } = await import("@/paraglide/messages");
const { overwriteGetLocale } = await import("@/paraglide/runtime");
overwriteGetLocale(() => "en");

const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { act, cleanup, renderHook } = await import("@testing-library/react");
const { useCreateAdmin } = await import("@/client/hooks/use-setup");

function renderCreateAdmin() {
	const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	function wrapper({ children }: { children: ReactNode }) {
		return createElement(QueryClientProvider, { client: queryClient }, children);
	}

	return renderHook(() => useCreateAdmin(), { wrapper });
}

const INPUT = { name: "Admin", email: "admin@example.com", password: "password123", setupToken: "token" };

afterEach(() => {
	cleanup();
	toastErrors.length = 0;
	rejectCreate = true;
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("create admin", () => {
	test("a failed creation reports the failure once", async () => {
		const view = renderCreateAdmin();

		await act(async () => {
			await view.result.current.mutateAsync(INPUT).catch(() => null);
		});

		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.setup_failed_to_configure());
		expect(toastErrors[0]?.error).toBe(failure);
	});

	test("a successful creation reports no failure", async () => {
		rejectCreate = false;
		const view = renderCreateAdmin();

		await act(async () => {
			await view.result.current.mutateAsync(INPUT);
		});

		expect(toastErrors).toHaveLength(0);
	});
});
