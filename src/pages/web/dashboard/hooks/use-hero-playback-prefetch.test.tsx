import { afterEach, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The hero rotation is deterministic, so only the current and next slide are
 * warmed: a pending idle wave is cancelled by a slide change, a dropped
 * in-flight fetch is aborted, and a slide already in the window (or already
 * cached fresh) is never requested again.
 */

ensureDom();

// Controllable idle callbacks: whenIdle schedules here instead of running.
const idleCallbacks = new Map<number, IdleRequestCallback>();
let nextIdleHandle = 0;
Object.defineProperty(globalThis, "requestIdleCallback", {
	configurable: true,
	value: (callback: IdleRequestCallback) => {
		const handle = ++nextIdleHandle;
		idleCallbacks.set(handle, callback);
		return handle;
	},
});
Object.defineProperty(globalThis, "cancelIdleCallback", {
	configurable: true,
	value: (handle: number) => {
		idleCallbacks.delete(handle);
	},
});

interface SuggestionCall {
	metadataId: string;
	signal?: AbortSignal;
}

const calls: SuggestionCall[] = [];
let deferredIds = new Set<string>();

await mockClientResource({
	me: {
		getPlaybackSuggestions: (metadataId: string, options?: { signal?: AbortSignal }) => {
			calls.push({ metadataId, signal: options?.signal });
			if (deferredIds.has(metadataId)) {
				return new Promise<never>((_resolve, reject) => {
					options?.signal?.addEventListener("abort", () => reject(options.signal?.reason ?? new Error("aborted")), {
						once: true,
					});
				});
			}
			return Promise.resolve({ suggestion: { mediaFileId: `file-${metadataId}`, type: "new" } });
		},
	},
});

const { act, cleanup, render, renderHook, waitFor } = await import("@testing-library/react");
const { usePlaybackSuggestion } = await import("@/client/hooks/use-me-playback");
const { mePlaybackKeys } = await import("@/client/utils/query-keys");
const { useHeroPlaybackPrefetch } = await import("@/pages/web/dashboard/hooks/use-hero-playback-prefetch");

function flushIdle() {
	const callbacks = [...idleCallbacks.values()];
	idleCallbacks.clear();
	act(() => {
		for (const callback of callbacks) callback({ didTimeout: false, timeRemaining: () => 50 });
	});
}

async function flushMicrotasks() {
	await act(async () => {
		await Promise.resolve();
	});
}

function newClient() {
	return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderPrefetch(client: QueryClient, ids: string[]) {
	return renderHook(({ ids: currentIds }) => useHeroPlaybackPrefetch(currentIds), {
		initialProps: { ids },
		wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
	});
}

function SuggestionProbe({ metadataId }: { metadataId: string }) {
	const { data } = usePlaybackSuggestion(metadataId);
	return <span>{data?.suggestion?.mediaFileId ?? "none"}</span>;
}

afterEach(() => {
	cleanup();
	calls.length = 0;
	deferredIds = new Set();
	idleCallbacks.clear();
});

registerDomSuite(() => {
	Reflect.deleteProperty(globalThis, "requestIdleCallback");
	Reflect.deleteProperty(globalThis, "cancelIdleCallback");
	mock.restore();
});

test("only the current and next slide are requested on the first idle step", async () => {
	const client = newClient();
	const { rerender } = renderPrefetch(client, ["meta-1", "meta-2"]);

	expect(calls).toEqual([]);
	flushIdle();

	await waitFor(() => expect(calls.map((call) => call.metadataId)).toEqual(["meta-1", "meta-2"]));
	await waitFor(() =>
		expect(client.getQueryData(mePlaybackKeys.suggestions("meta-2"))).toMatchObject({
			suggestion: { mediaFileId: "file-meta-2" },
		}),
	);

	// A single-slide window (duplicated id) does not re-request the cached slide.
	rerender({ ids: ["meta-2", "meta-2"] });
	flushIdle();
	await flushMicrotasks();

	expect(calls.map((call) => call.metadataId)).toEqual(["meta-1", "meta-2"]);
});

test("the next slide is warm when it becomes current and is not re-requested", async () => {
	const client = newClient();
	const { rerender } = renderPrefetch(client, ["meta-1", "meta-2"]);
	flushIdle();
	await waitFor(() => expect(client.getQueryData(mePlaybackKeys.suggestions("meta-2"))).toBeDefined());

	rerender({ ids: ["meta-2", "meta-3"] });
	flushIdle();

	await waitFor(() => expect(client.getQueryData(mePlaybackKeys.suggestions("meta-3"))).toBeDefined());
	// meta-2 was already cached fresh from the previous step: no second request.
	expect(calls.map((call) => call.metadataId)).toEqual(["meta-1", "meta-2", "meta-3"]);

	// The Play button's hook reads the warm entry without a new request.
	const probe = render(
		<QueryClientProvider client={client}>
			<SuggestionProbe metadataId="meta-2" />
		</QueryClientProvider>,
	);
	await waitFor(() => expect(probe.getByText("file-meta-2")).toBeTruthy());
	expect(calls.map((call) => call.metadataId)).toEqual(["meta-1", "meta-2", "meta-3"]);
});

test("a slide change before idle cancels the pending wave", async () => {
	const client = newClient();
	const { rerender } = renderPrefetch(client, ["meta-1", "meta-2"]);

	rerender({ ids: ["meta-3", "meta-4"] });
	flushIdle();

	await waitFor(() => expect(calls.map((call) => call.metadataId)).toEqual(["meta-3", "meta-4"]));
	await flushMicrotasks();
	expect(calls.map((call) => call.metadataId)).toEqual(["meta-3", "meta-4"]);
});

test("an in-flight prefetch for a dropped slide is aborted, the staying slide is not", async () => {
	deferredIds = new Set(["meta-1"]);
	const client = newClient();
	const { rerender } = renderPrefetch(client, ["meta-1", "meta-2"]);
	flushIdle();

	await waitFor(() => expect(client.getQueryData(mePlaybackKeys.suggestions("meta-2"))).toBeDefined());
	await waitFor(() => expect(calls.map((call) => call.metadataId)).toEqual(["meta-1", "meta-2"]));

	rerender({ ids: ["meta-2", "meta-3"] });
	flushIdle();

	await waitFor(() => expect(calls.find((call) => call.metadataId === "meta-1")?.signal?.aborted).toBe(true));
	await waitFor(() => expect(client.getQueryData(mePlaybackKeys.suggestions("meta-3"))).toBeDefined());
	expect(calls.find((call) => call.metadataId === "meta-2")?.signal?.aborted).toBe(false);
	expect(client.getQueryData(mePlaybackKeys.suggestions("meta-1"))).toBeUndefined();
});

test("an empty window requests nothing", async () => {
	const client = newClient();
	renderPrefetch(client, []);
	flushIdle();
	await flushMicrotasks();

	expect(calls).toEqual([]);
});
