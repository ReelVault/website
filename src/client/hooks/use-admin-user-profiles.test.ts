import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { AdminUserProfile, ProfilePreferences } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { adminKeys, profileKeys } from "@/client/utils/query-keys";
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

const createdProfile: AdminUserProfile = {
	id: "p-new",
	userId: "user-1",
	name: "Guest",
	avatarUrl: null,
	hasPin: false,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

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

let listProfilesCalls = 0;
const updateDeferreds: Array<Deferred<ProfilePreferences>> = [];
const resetDeferreds: Array<Deferred<ProfilePreferences>> = [];

await mockClientResource({
	admin: {
		users: {
			listProfiles: () => {
				listProfilesCalls += 1;

				return Promise.resolve([]);
			},
			createProfile: () => Promise.resolve(createdProfile),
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
const { useAdminUserProfilePreferences, useAdminUserProfiles } = await import("@/client/hooks/use-admin-user-profiles");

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

	test("a disabled profiles read still exposes working mutations and per-user invalidation", async () => {
		const callsBefore = listProfilesCalls;
		const { result, unmount } = renderHook(() => useAdminUserProfiles("user-1", { enabled: false }), { wrapper });
		await act(async () => {
			await Promise.resolve();
		});
		expect(listProfilesCalls).toBe(callsBefore);

		queryClient.setQueryData(adminKeys.userFull("user-1"), { user: { id: "user-1" }, profiles: [] });
		await act(async () => {
			await result.current.createProfile({ name: "Guest" });
		});

		expect(listProfilesCalls).toBe(callsBefore);
		expect(queryClient.getQueryState(adminKeys.userFull("user-1"))?.isInvalidated).toBe(true);
		unmount();
	});

	test("a profile write invalidates the user's detail, sessions, full composite and profile list — and no other user's", async () => {
		const { result, unmount } = renderHook(() => useAdminUserProfiles("user-1"), { wrapper });
		await waitFor(() => expect(result.current.hasData).toBe(true));

		// Seed the sibling per-user reads the detail page keeps, plus another user's sessions.
		queryClient.setQueryData(adminKeys.user("user-1"), { id: "user-1" });
		queryClient.setQueryData(adminKeys.userSessions("user-1"), { data: [] });
		queryClient.setQueryData(adminKeys.userFull("user-1"), { user: { id: "user-1" }, profiles: [] });
		queryClient.setQueryData(adminKeys.userSessions("user-2"), { data: [] });
		const callsBefore = listProfilesCalls;

		await act(async () => {
			await result.current.createProfile({ name: "Guest" });
		});

		// The active profiles query refetched (its invalidated flag clears on refetch);
		// the inactive seeded reads stay marked invalidated until they next mount.
		expect(listProfilesCalls).toBeGreaterThan(callsBefore);
		for (const key of [adminKeys.user("user-1"), adminKeys.userSessions("user-1"), adminKeys.userFull("user-1")]) {
			expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
		}
		expect(queryClient.getQueryState(adminKeys.userSessions("user-2"))?.isInvalidated).toBe(false);
		unmount();
	});
});
