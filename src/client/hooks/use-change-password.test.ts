import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { createElement, type ReactNode } from "react";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** A failed password change is reported by the hook itself, whatever the caller does next. */

beforeAll(() => ensureDom());

const failure = new Error("offline");
let rejectChange = true;
await mockClientResource({
	me: {
		changePassword: () => (rejectChange ? Promise.reject(failure) : Promise.resolve({})),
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
const { useChangePassword } = await import("@/client/hooks/use-change-password");

function renderChangePassword() {
	const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	function wrapper({ children }: { children: ReactNode }) {
		return createElement(QueryClientProvider, { client: queryClient }, children);
	}

	return renderHook(() => useChangePassword(), { wrapper });
}

afterEach(() => {
	cleanup();
	toastErrors.length = 0;
	rejectChange = true;
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("change password", () => {
	test("a failed change reports the failure once", async () => {
		const view = renderChangePassword();

		await act(async () => {
			await view.result.current.mutateAsync({ currentPassword: "old-password", newPassword: "new-password" }).catch(() => null);
		});

		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.user_failed_to_change_password());
		expect(toastErrors[0]?.error).toBe(failure);
	});

	test("a successful change reports no failure", async () => {
		rejectChange = false;
		const view = renderChangePassword();

		await act(async () => {
			await view.result.current.mutateAsync({ currentPassword: "old-password", newPassword: "new-password" });
		});

		expect(toastErrors).toHaveLength(0);
	});
});
