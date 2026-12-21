import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { ProfilePreferences, SwitchProfileResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import {
	collectionKeys,
	companyKeys,
	episodeKeys,
	genreKeys,
	keywordKeys,
	mediaKeys,
	mePlaybackKeys,
	personKeys,
	pluginKeys,
	profileKeys,
	searchKeys,
	seasonKeys,
	subtitleKeys,
	titleHistoryKeys,
	viewerKeys,
} from "@/client/utils/query-keys";
import { buildSearchRequest } from "@/client/utils/search-request";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { PREFERENCES } from "@/test-utils/viewer-fixture";

/**
 * A profile switch must not leave the previous profile's viewing data in the
 * shared cache: title history, `/me` series progress/up-next and universal
 * search results are all keyed by profile-agnostic roots and are evaluated
 * server-side against the active profile, so a surviving entry would be
 * served — fresh within its staleTime — to the next profile.
 */

ensureDom();

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { useCopyProfilePreferences, useProfilePreferences, useResetProfilePreferences, writeProfilePreferencesPatch } =
	await import("@/client/hooks/use-profile-preferences");
const { useSwitchProfile } = await import("@/client/hooks/use-profiles");

const switchCalls: Array<{ profileId: string; pin?: string }> = [];
const originalSwitch = reelvault.profiles.switch.bind(reelvault.profiles);

reelvault.profiles.switch = (body: { profileId: string; pin?: string }) => {
	switchCalls.push(body);
	const resolved: SwitchProfileResponse = { success: true };

	return Promise.resolve(resolved);
};

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (error: unknown) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<T>((_resolve, _reject) => {
		resolve = _resolve;
		reject = _reject;
	});

	return { promise, resolve, reject };
}

const saveDeferreds: Array<Deferred<ProfilePreferences>> = [];
const originalGetPreferences = reelvault.profiles.getPreferences.bind(reelvault.profiles);
const originalUpdatePreferences = reelvault.profiles.updatePreferences.bind(reelvault.profiles);

reelvault.profiles.getPreferences = () => Promise.resolve({ ...PREFERENCES, theme: "system", autoplay: true });
reelvault.profiles.updatePreferences = () => {
	const pending = deferred<ProfilePreferences>();
	saveDeferreds.push(pending);

	return pending.promise;
};

const resetDeferreds: Array<Deferred<ProfilePreferences>> = [];
const originalResetPreferences = reelvault.profiles.resetPreferences.bind(reelvault.profiles);

reelvault.profiles.resetPreferences = () => {
	const pending = deferred<ProfilePreferences>();
	resetDeferreds.push(pending);

	return pending.promise;
};

const copyDeferreds: Array<Deferred<ProfilePreferences>> = [];
const originalCopyPreferences = reelvault.profiles.copyPreferences.bind(reelvault.profiles);

reelvault.profiles.copyPreferences = () => {
	const pending = deferred<ProfilePreferences>();
	copyDeferreds.push(pending);

	return pending.promise;
};

afterEach(() => {
	cleanup();
	switchCalls.length = 0;
	saveDeferreds.length = 0;
	resetDeferreds.length = 0;
	copyDeferreds.length = 0;
});

afterAll(() => {
	reelvault.profiles.switch = originalSwitch;
	reelvault.profiles.getPreferences = originalGetPreferences;
	reelvault.profiles.updatePreferences = originalUpdatePreferences;
	reelvault.profiles.resetPreferences = originalResetPreferences;
	reelvault.profiles.copyPreferences = originalCopyPreferences;
});
registerDomSuite();

describe("profile switch cache purge", () => {
	test("drops title history, episode progress/up-next, season progress, taxonomy card state and search entries of the previous profile", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const searchRequest = buildSearchRequest("matrix", undefined, 1);

		client.setQueryData(titleHistoryKeys.forTitle("title-1"), { pages: [{ page: 1 }], pageParams: [1] });
		client.setQueryData(episodeKeys.seriesProgress("series-1"), { completedEpisodes: 3 });
		client.setQueryData(episodeKeys.upNext("series-1", 10), { data: [{ id: "ep-1" }] });
		// Season watched counts are the active profile's (`include=progress`); serving
		// them to the next profile after a switch would show the wrong counts for 24h.
		client.setQueryData(seasonKeys.byMetadata("series-1", true), { data: [{ id: "season-1", progress: { watched: 3, total: 10 } }] });
		client.setQueryData(seasonKeys.byMetadata("series-1"), { data: [{ id: "season-1" }] });
		// Genre/keyword/company title lists carry the profile's card `state` fragment.
		client.setQueryData(genreKeys.metadata("genre-1", { page: 1, limit: 24 }), { data: [{ id: "title-1", state: { status: "watched" } }] });
		client.setQueryData(keywordKeys.metadata("keyword-1", { page: 1, limit: 24 }), {
			data: [{ id: "title-1", state: { status: "watched" } }],
		});
		client.setQueryData(companyKeys.metadata("company-1", { page: 1, limit: 24 }), {
			data: [{ id: "title-1", state: { status: "watched" } }],
		});
		client.setQueryData(searchKeys.universal(searchRequest), { data: [{ id: "title-1" }] });
		client.setQueryData(mePlaybackKeys.titleStates(), { "title-1": { inDefaultList: false, status: "watched", progressPercent: null } });
		// Media files are server-filtered by the active profile's content policy
		// (lists and by-id reads), and the player keeps them for 60s.
		client.setQueryData(mediaKeys.byMetadata("title-1"), { data: [{ id: "file-1" }] });
		client.setQueryData(mediaKeys.playback("file-1"), { id: "file-1", streams: [] });
		// Subtitle lists/content resolve against the active profile's policy too.
		client.setQueryData(subtitleKeys.byMediaFile("file-1"), [{ id: "sub-1" }]);
		client.setQueryData(subtitleKeys.content("sub-1"), "WEBVTT");
		// Plugin route handlers run with the active profile in their request
		// context, so schema sources, search results and pre-roll entries are
		// resolved for that profile but keyed without it.
		client.setQueryData(pluginKeys.schemaSource("plugin-1", "/items", {}), { items: [1] });
		client.setQueryData(pluginKeys.search("plugin-1", "matrix"), { items: [] });
		client.setQueryData(pluginKeys.playbackPreRoll("plugin-1", "file-1"), { entries: [] });
		// Keyed by profile id on purpose: another profile's entry must survive.
		client.setQueryData(profileKeys.preferences("p1"), { language: "en" });
		// Admin media files live under the separate admin root, not `media-files`.
		client.setQueryData(mediaKeys.adminFiles(), { data: [{ id: "file-1" }] });
		// Profile-dependent viewer slices drop; the public server/setup/announcement slices survive.
		client.setQueryData(viewerKeys.server(), { version: "1.7.0" });
		client.setQueryData(viewerKeys.setup(), { required: false });
		client.setQueryData(viewerKeys.announcement(), { id: "announcement-1" });
		client.setQueryData(viewerKeys.permissions(), { permissions: [], capabilities: {} });
		client.setQueryData(viewerKeys.navigation(), { admin: [], user: [], hidden: [], pluginPages: [] });
		// Catalog dictionary rows (collections, people) carry no profile-resolved
		// data: their member/title reads go through the metadata root above.
		client.setQueryData(collectionKeys.detail("collection-1"), { id: "collection-1" });
		client.setQueryData(personKeys.detail("person-1"), { id: "person-1" });

		function wrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => useSwitchProfile(), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ profileId: "p2" });
		});
		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(switchCalls).toEqual([{ profileId: "p2", pin: undefined }]);
		expect(client.getQueryData(titleHistoryKeys.forTitle("title-1"))).toBeUndefined();
		expect(client.getQueryData(episodeKeys.seriesProgress("series-1"))).toBeUndefined();
		expect(client.getQueryData(episodeKeys.upNext("series-1", 10))).toBeUndefined();
		expect(client.getQueryData(seasonKeys.byMetadata("series-1", true))).toBeUndefined();
		expect(client.getQueryData(seasonKeys.byMetadata("series-1"))).toBeUndefined();
		expect(client.getQueryData(genreKeys.metadata("genre-1", { page: 1, limit: 24 }))).toBeUndefined();
		expect(client.getQueryData(keywordKeys.metadata("keyword-1", { page: 1, limit: 24 }))).toBeUndefined();
		expect(client.getQueryData(companyKeys.metadata("company-1", { page: 1, limit: 24 }))).toBeUndefined();
		expect(client.getQueryData(searchKeys.universal(searchRequest))).toBeUndefined();
		expect(client.getQueryData(mePlaybackKeys.titleStates())).toBeUndefined();
		expect(client.getQueryData(mediaKeys.byMetadata("title-1"))).toBeUndefined();
		expect(client.getQueryData(mediaKeys.playback("file-1"))).toBeUndefined();
		expect(client.getQueryData(subtitleKeys.byMediaFile("file-1"))).toBeUndefined();
		expect(client.getQueryData(subtitleKeys.content("sub-1"))).toBeUndefined();
		expect(client.getQueryData(pluginKeys.schemaSource("plugin-1", "/items", {}))).toBeUndefined();
		expect(client.getQueryData(pluginKeys.search("plugin-1", "matrix"))).toBeUndefined();
		expect(client.getQueryData(pluginKeys.playbackPreRoll("plugin-1", "file-1"))).toBeUndefined();
		expect(client.getQueryData(profileKeys.preferences("p1"))).toEqual({ language: "en" });
		expect(client.getQueryData(mediaKeys.adminFiles())).toEqual({ data: [{ id: "file-1" }] });
		expect(client.getQueryData(viewerKeys.server())).toEqual({ version: "1.7.0" });
		expect(client.getQueryData(viewerKeys.setup())).toEqual({ required: false });
		expect(client.getQueryData(viewerKeys.announcement())).toEqual({ id: "announcement-1" });
		expect(client.getQueryData(viewerKeys.permissions())).toBeUndefined();
		expect(client.getQueryData(viewerKeys.navigation())).toBeUndefined();
		expect(client.getQueryData(collectionKeys.detail("collection-1"))).toEqual({ id: "collection-1" });
		expect(client.getQueryData(personKeys.detail("person-1"))).toEqual({ id: "person-1" });
	});
});

const BASE: ProfilePreferences = { ...PREFERENCES, theme: "system", autoplay: true };

function setup() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	function wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
	}

	const { result } = renderHook(() => useProfilePreferences("p1"), { wrapper });

	return { client, result };
}

function save(
	result: { current: ReturnType<typeof useProfilePreferences> },
	patch: Parameters<ReturnType<typeof useProfilePreferences>["updatePreferences"]>[0],
): Promise<void> {
	let settled: Promise<void> = Promise.resolve();
	act(() => {
		settled = (async () => {
			try {
				await result.current.updatePreferences(patch);
			} catch {
				// The tests observe the rollback through the cache, not the rejection.
			}
		})();
	});

	return settled;
}

/**
 * Two immediate saves queue per profile: the second request starts only after
 * the first settles, on disjoint fields and on the same field alike, and a
 * reset queued behind a hanging save still lands on the reset object.
 */
describe("profile preferences optimistic saves", () => {
	test("a slow success keeps the later optimistic patch on other fields", async () => {
		const { client, result } = setup();
		await waitFor(() => expect(result.current.preferences?.theme).toBe("system"));

		const first = save(result, { theme: "dark" });
		const second = save(result, { autoplay: false });

		// Serialized: only the first request is in flight; the second waits.
		await waitFor(() => expect(saveDeferreds).toHaveLength(1));
		const optimistic = client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"));
		expect(optimistic?.theme).toBe("dark");
		expect(optimistic?.autoplay).toBe(true);

		// The first save echoes the whole object with autoplay still at the server value.
		await act(async () => {
			saveDeferreds[0]?.resolve({ ...BASE, theme: "dark" });
			await first;
		});

		await waitFor(() => expect(saveDeferreds).toHaveLength(2));
		const afterFirst = client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"));
		expect(afterFirst?.theme).toBe("dark");
		expect(afterFirst?.autoplay).toBe(false);

		await act(async () => {
			saveDeferreds[1]?.reject(new Error("boom"));
			await second;
		});

		const settled = client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"));
		expect(settled?.theme).toBe("dark");
		expect(settled?.autoplay).toBe(true);
	});

	test("two failed saves land back on the server state, not on an optimistic snapshot", async () => {
		const { client, result } = setup();
		await waitFor(() => expect(result.current.preferences?.theme).toBe("system"));

		const first = save(result, { theme: "dark" });
		const second = save(result, { autoplay: false });

		await waitFor(() => expect(saveDeferreds).toHaveLength(1));
		await act(async () => {
			saveDeferreds[0]?.reject(new Error("boom"));
			await first;
		});

		await waitFor(() => expect(saveDeferreds).toHaveLength(2));
		const afterFirst = client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"));
		expect(afterFirst?.theme).toBe("system");
		expect(afterFirst?.autoplay).toBe(false);

		await act(async () => {
			saveDeferreds[1]?.reject(new Error("boom"));
			await second;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({
			theme: "system",
			autoplay: true,
		});
	});

	test("two rapid changes to the same field settle in call order: a failed first save keeps the second one's success", async () => {
		const { client, result } = setup();
		await waitFor(() => expect(result.current.preferences?.theme).toBe("system"));

		const first = save(result, { theme: "dark" });
		const second = save(result, { theme: "light" });

		await waitFor(() => expect(saveDeferreds).toHaveLength(1));
		await act(async () => {
			saveDeferreds[0]?.reject(new Error("boom"));
			await first;
		});

		await waitFor(() => expect(saveDeferreds).toHaveLength(2));
		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))?.theme).toBe("light");

		await act(async () => {
			saveDeferreds[1]?.resolve({ ...BASE, theme: "light" });
			await second;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({ theme: "light" });
	});

	test("two rapid changes to the same field, both failing, land back on the server value", async () => {
		const { client, result } = setup();
		await waitFor(() => expect(result.current.preferences?.theme).toBe("system"));

		const first = save(result, { theme: "dark" });
		const second = save(result, { theme: "light" });

		await waitFor(() => expect(saveDeferreds).toHaveLength(1));
		await act(async () => {
			saveDeferreds[0]?.reject(new Error("boom"));
			await first;
		});

		await waitFor(() => expect(saveDeferreds).toHaveLength(2));
		await act(async () => {
			saveDeferreds[1]?.reject(new Error("boom"));
			await second;
		});

		// Never the first save's optimistic "dark": that value never reached the server.
		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({ theme: "system" });
	});

	test("a subtitle patch through the shared writer queues behind a hanging save and keeps both changes", async () => {
		const { client, result } = setup();
		await waitFor(() => expect(result.current.preferences?.theme).toBe("system"));

		const first = save(result, { autoplay: false });
		await waitFor(() => expect(saveDeferreds).toHaveLength(1));

		// The player's subtitle save goes through the same writer: its request
		// must not start while the autoplay save is still in flight.
		let patchSettled: Promise<void> = Promise.resolve();
		act(() => {
			patchSettled = (async () => {
				try {
					await writeProfilePreferencesPatch(client, "p1", { subtitleSize: "large" });
				} catch {
					// Observed through the cache below.
				}
			})();
		});
		expect(saveDeferreds).toHaveLength(1);

		await act(async () => {
			saveDeferreds[0]?.resolve({ ...BASE, autoplay: false });
			await first;
		});

		await waitFor(() => expect(saveDeferreds).toHaveLength(2));
		await act(async () => {
			// The patch echo still carries the pre-save autoplay value; merging
			// per patch field keeps the queued save's change.
			saveDeferreds[1]?.resolve({ ...BASE, autoplay: true, subtitleSize: "large" });
			await patchSettled;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({
			autoplay: false,
			subtitleSize: "large",
		});
	});

	test("a reset queued behind a hanging save lands on the reset object", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => ({ preferencesHook: useProfilePreferences("p1"), resetHook: useResetProfilePreferences("p1") }), {
			wrapper,
		});
		await waitFor(() => expect(result.current.preferencesHook.preferences?.theme).toBe("system"));

		const update = save({ current: result.current.preferencesHook }, { theme: "dark" });
		let resetSettled: Promise<void> = Promise.resolve();
		act(() => {
			resetSettled = (async () => {
				try {
					await result.current.resetHook.mutateAsync();
				} catch {
					// Observed through the cache below.
				}
			})();
		});

		// The reset request waits for the hanging save to settle first.
		await waitFor(() => expect(saveDeferreds).toHaveLength(1));
		expect(resetDeferreds).toHaveLength(0);

		await act(async () => {
			saveDeferreds[0]?.resolve({ ...BASE, theme: "dark" });
			await update;
		});

		await waitFor(() => expect(resetDeferreds).toHaveLength(1));
		await act(async () => {
			resetDeferreds[0]?.resolve({ ...BASE, theme: "light", autoplay: false });
			await resetSettled;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({
			theme: "light",
			autoplay: false,
		});
	});

	test("saves from two hook instances for the same profile share the scope queue", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => ({ first: useProfilePreferences("p1"), second: useProfilePreferences("p1") }), { wrapper });
		await waitFor(() => expect(result.current.first.preferences?.theme).toBe("system"));

		const first = save({ current: result.current.first }, { theme: "dark" });
		const second = save({ current: result.current.second }, { autoplay: false });

		// Serialized across instances: only the first request is in flight.
		await waitFor(() => expect(saveDeferreds).toHaveLength(1));

		await act(async () => {
			saveDeferreds[0]?.resolve({ ...BASE, theme: "dark" });
			await first;
		});

		await waitFor(() => expect(saveDeferreds).toHaveLength(2));
		await act(async () => {
			saveDeferreds[1]?.resolve({ ...BASE, theme: "dark", autoplay: false });
			await second;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({
			theme: "dark",
			autoplay: false,
		});
	});

	test("a hanging save does not block another profile's save", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => ({ p1: useProfilePreferences("p1"), p2: useProfilePreferences("p2") }), { wrapper });
		await waitFor(() => expect(result.current.p1.preferences?.theme).toBe("system"));
		await waitFor(() => expect(result.current.p2.preferences?.theme).toBe("system"));

		const first = save({ current: result.current.p1 }, { theme: "dark" });
		const second = save({ current: result.current.p2 }, { autoplay: false });

		// Different scope ids: the p2 request starts while p1 is in flight.
		await waitFor(() => expect(saveDeferreds).toHaveLength(2));

		await act(async () => {
			saveDeferreds[0]?.resolve({ ...BASE, theme: "dark" });
			await first;
		});
		await act(async () => {
			saveDeferreds[1]?.resolve({ ...BASE, autoplay: false });
			await second;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({ theme: "dark", autoplay: true });
		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p2"))).toMatchObject({ theme: "system", autoplay: false });
	});

	test("a copy queued behind a hanging save lands on the copied object", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function wrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => ({ preferencesHook: useProfilePreferences("p1"), copyHook: useCopyProfilePreferences("p1") }), {
			wrapper,
		});
		await waitFor(() => expect(result.current.preferencesHook.preferences?.theme).toBe("system"));

		const update = save({ current: result.current.preferencesHook }, { theme: "dark" });
		let copySettled: Promise<void> = Promise.resolve();
		act(() => {
			copySettled = (async () => {
				try {
					await result.current.copyHook.mutateAsync("p-source");
				} catch {
					// Observed through the cache below.
				}
			})();
		});

		// The copy request waits for the hanging save to settle first.
		await waitFor(() => expect(saveDeferreds).toHaveLength(1));
		expect(copyDeferreds).toHaveLength(0);

		await act(async () => {
			saveDeferreds[0]?.resolve({ ...BASE, theme: "dark" });
			await update;
		});

		await waitFor(() => expect(copyDeferreds).toHaveLength(1));
		await act(async () => {
			copyDeferreds[0]?.resolve({ ...BASE, theme: "light", autoplay: false });
			await copySettled;
		});

		expect(client.getQueryData<ProfilePreferences>(profileKeys.preferences("p1"))).toMatchObject({
			theme: "light",
			autoplay: false,
		});
	});
});
