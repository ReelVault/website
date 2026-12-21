import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { episodeKeys, mePlaybackKeys, metadataKeys, seasonKeys, watchedHistoryKeys } from "@/client/utils/query-keys";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Watched state is server-owned: marking watched is a watched-history write.
 * A playback-position sentinel through the progress endpoint must never return.
 */

beforeAll(() => ensureDom());

const { act, cleanup, renderHook } = await import("@testing-library/react");
const { m } = await import("@/paraglide/messages");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

const bulkCalls: string[][] = [];
const progressCalls: Array<{ mediaFileId: string; position: number }> = [];
let bulkBehavior: "resolve" | "reject" = "resolve";

await mockClientResource({
	me: {
		bulkCreateWatchedHistory: (ids: string[]) => {
			bulkCalls.push(ids);
			if (bulkBehavior === "reject") return Promise.reject(new Error("offline"));
			return Promise.resolve({ updated: ids.length });
		},
		updatePlaybackProgress: (mediaFileId: string, body: { position: number }) => {
			progressCalls.push({ mediaFileId, position: body.position });
			return Promise.resolve();
		},
	},
});

const successToasts: string[] = [];
await mock.module("@/utils/toast-facade", () => ({
	toast: { success: (message: string) => successToasts.push(message) },
}));

const toastErrors: string[] = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string) => toastErrors.push(message),
}));

const { usePlaybackMutations } = await import("@/client/hooks/use-me-playback");

function makeClient() {
	return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

function renderMutations(client: QueryClient, metadataId?: string) {
	const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

	return renderHook(() => usePlaybackMutations(metadataId), { wrapper });
}

beforeEach(() => {
	bulkCalls.length = 0;
	progressCalls.length = 0;
	successToasts.length = 0;
	toastErrors.length = 0;
	bulkBehavior = "resolve";
});

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

describe("mark watched is a watched-history write", () => {
	test("writes one history id and invalidates the playback domain of that title", async () => {
		const client = makeClient();
		const invalidatedKeys = [
			mePlaybackKeys.continueWatching(),
			mePlaybackKeys.progressAll(),
			seasonKeys.progressAll(),
			mePlaybackKeys.suggestionsAll(),
			watchedHistoryKeys.listAll(),
			metadataKeys.details("meta-1"),
			episodeKeys.seriesProgress("meta-1"),
			episodeKeys.upNextAll("meta-1"),
		];
		for (const key of invalidatedKeys) client.setQueryData(key, {});
		const otherTitle = metadataKeys.details("meta-2");
		client.setQueryData(otherTitle, {});

		const view = renderMutations(client, "meta-1");
		await act(async () => {
			await view.result.current.markAsWatched({ mediaFileId: "file-1", metadataId: "meta-1" });
		});

		expect(bulkCalls).toEqual([["file-1"]]);
		expect(progressCalls).toEqual([]);
		expect(successToasts).toContain(m.toast_me_playback_marked_watched());
		for (const key of invalidatedKeys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
		expect(client.getQueryState(otherTitle)?.isInvalidated).toBe(false);
	});

	test("marks a file with no known duration watched without inventing a position", async () => {
		const view = renderMutations(makeClient());

		await act(async () => {
			await view.result.current.markAsWatched({ mediaFileId: "file-2" });
		});

		expect(bulkCalls).toEqual([["file-2"]]);
		expect(progressCalls).toEqual([]);
	});

	test("a refused history write reports the failure and leaves the cache untouched", async () => {
		bulkBehavior = "reject";
		const client = makeClient();
		const progressKey = mePlaybackKeys.progressAll();
		client.setQueryData(progressKey, {});
		const view = renderMutations(client);

		let failure: unknown;
		await act(async () => {
			failure = await view.result.current.markAsWatched({ mediaFileId: "file-3" }).catch((error: unknown) => error);
		});

		expect(failure).toBeInstanceOf(Error);
		expect(toastErrors).toContain(m.toast_me_playback_mark_watched_failed());
		expect(client.getQueryState(progressKey)?.isInvalidated).toBe(false);
	});
});
