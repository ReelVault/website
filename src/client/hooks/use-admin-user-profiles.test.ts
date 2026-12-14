import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { ProfilePreferences } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { profileKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The admin preferences editor's Save and Reset write the same object: they
 * share one queue, so a reset requested while a save is still in flight does
 * not send its request until the save settles, and the reset echo — landing
 * last by construction — is the state the cache keeps.
 */

function asPreferences(partial: Partial<ProfilePreferences>): ProfilePreferences {
	return partial as ProfilePreferences;
}

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((_resolve) => {
		resolve = _resolve;
	});

	return { promise, resolve };
}

const updateDeferreds: Array<Deferred<ProfilePreferences>> = [];
const resetDeferreds: Array<Deferred<ProfilePreferences>> = [];

await mockClientResource({
	admin: {
		users: {
			getProfilePreferences: () => Promise.resolve(asPreferences({ theme: "system", autoplay: true })),
			updateProfilePreferences: () => {
				const pending = deferred<ProfilePreferences>();
				updateDeferreds.push(pending);

				return pending.promise;
			},
			resetProfilePreferences: () => {
				const pending = deferred<ProfilePreferences>();
				resetDeferreds.push(pending);

				return pending.promise;
			},
		},
	},
});

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { act, renderHook, waitFor } = await import("@testing-library/react");
const { useAdminUserProfilePreferences } = await import("@/client/hooks/use-admin-user-profiles");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	updateDeferreds.length = 0;
	resetDeferreds.length = 0;
});

describe("admin profile preferences writes", () => {
	test("a reset requested during a hanging save waits for it, then lands on the reset object", async () => {
		const { result, unmount } = renderHook(() => useAdminUserProfilePreferences("user-1", "p1"), { wrapper });
		await waitFor(() => expect(result.current.preferences?.theme).toBe("system"));

		let saveSettled: Promise<void> = Promise.resolve();
		act(() => {
			saveSettled = (async () => {
				try {
					await result.current.updatePreferences({ theme: "dark" });
				} catch {
					// Observed through the cache below.
				}
			})();
		});
		await waitFor(() => expect(updateDeferreds).toHaveLength(1));

		let resetSettled: Promise<void> = Promise.resolve();
		act(() => {
			resetSettled = (async () => {
				try {
					await result.current.resetPreferences();
				} catch {
					// Observed through the cache below.
				}
			})();
		});

		// Serialized: the reset request has not been sent yet.
		expect(resetDeferreds).toHaveLength(0);

		await act(async () => {
			updateDeferreds[0]?.resolve(asPreferences({ theme: "dark", autoplay: true }));
			await saveSettled;
		});
		expect(queryClient.getQueryData<ProfilePreferences>(profileKeys.adminUserProfilePreferences("user-1", "p1"))).toMatchObject({
			theme: "dark",
		});

		await waitFor(() => expect(resetDeferreds).toHaveLength(1));
		await act(async () => {
			resetDeferreds[0]?.resolve(asPreferences({ theme: "light", autoplay: false }));
			await resetSettled;
		});

		expect(queryClient.getQueryData<ProfilePreferences>(profileKeys.adminUserProfilePreferences("user-1", "p1"))).toMatchObject({
			theme: "light",
			autoplay: false,
		});
		unmount();
	});
});
