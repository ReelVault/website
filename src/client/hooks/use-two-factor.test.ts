import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { createElement, type ReactNode } from "react";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** Every two-factor mutation reports its own failure from the hook, with the message its step used to show. */

beforeAll(() => ensureDom());

const failure = new Error("offline");
let rejectCalls = true;
const maybeReject = <T>(value: T): Promise<T> => (rejectCalls ? Promise.reject(failure) : Promise.resolve(value));
await mockClientResource({
	me: {
		startTwoFactor: () => maybeReject({ totpURI: "otpauth://x", backupCodes: ["code"] }),
		confirmTwoFactor: () => maybeReject({}),
		disableTwoFactor: () => maybeReject({}),
		regenerateBackupCodes: () => maybeReject({ backupCodes: ["code"] }),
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
const { useTwoFactor } = await import("@/client/hooks/use-two-factor");

function renderTwoFactor() {
	const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	function wrapper({ children }: { children: ReactNode }) {
		return createElement(QueryClientProvider, { client: queryClient }, children);
	}

	return renderHook(() => useTwoFactor(), { wrapper });
}

afterEach(() => {
	cleanup();
	toastErrors.length = 0;
	rejectCalls = true;
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("two-factor mutations", () => {
	test("a failed enrollment reports an incorrect password once", async () => {
		const view = renderTwoFactor();

		await act(async () => {
			await view.result.current.enableMutation.mutateAsync({ password: "wrong" }).catch(() => null);
		});

		expect(toastErrors).toEqual([{ message: m.user_incorrect_password(), error: failure }]);
	});

	test("a failed verification reports an invalid code once", async () => {
		const view = renderTwoFactor();

		await act(async () => {
			await view.result.current.verifyMutation.mutateAsync({ code: "000000" }).catch(() => null);
		});

		expect(toastErrors).toEqual([{ message: m.user_invalid_verification_code(), error: failure }]);
	});

	test("a failed disable reports the failure once", async () => {
		const view = renderTwoFactor();

		await act(async () => {
			await view.result.current.disableMutation.mutateAsync({ password: "wrong" }).catch(() => null);
		});

		expect(toastErrors).toEqual([{ message: m.user_failed_to_disable_2fa(), error: failure }]);
	});

	test("a failed backup-code regeneration reports an incorrect password once", async () => {
		const view = renderTwoFactor();

		await act(async () => {
			await view.result.current.generateBackupCodesMutation.mutateAsync({ password: "wrong" }).catch(() => null);
		});

		expect(toastErrors).toEqual([{ message: m.user_incorrect_password(), error: failure }]);
	});

	test("a successful enrollment reports no failure", async () => {
		rejectCalls = false;
		const view = renderTwoFactor();

		await act(async () => {
			await view.result.current.enableMutation.mutateAsync({ password: "right" });
		});

		expect(toastErrors).toHaveLength(0);
	});
});
