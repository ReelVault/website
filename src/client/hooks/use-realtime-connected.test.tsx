import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { adminKeys, downloadKeys, playbackSessionKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Polls fully covered by realtime events run only while the socket is not
 * open: unknown/connecting/disconnected keeps the poll (offline fallback), an
 * open socket stops it, and closing the socket resumes it. Keys whose events
 * do not cover every writer (resources samples between alerts; cache stats
 * filled by ordinary requests/playback) keep polling in both states.
 * Reconnect/resync freshness is pinned in realtime-provider.test.tsx.
 */

beforeAll(() => ensureDom());

class FakeWebSocket {
	static instances: FakeWebSocket[] = [];
	static readonly OPEN = 1;

	readonly url: string;
	readyState = 0;
	readonly sent: string[] = [];
	private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

	constructor(url: string) {
		this.url = url;
		FakeWebSocket.instances.push(this);
	}

	addEventListener(type: string, callback: (event: unknown) => void): void {
		let callbacks = this.listeners.get(type);
		if (!callbacks) {
			callbacks = new Set();
			this.listeners.set(type, callbacks);
		}
		callbacks.add(callback);
	}

	removeEventListener(type: string, callback: (event: unknown) => void): void {
		this.listeners.get(type)?.delete(callback);
	}

	send(data: string): void {
		this.sent.push(data);
	}

	open(): void {
		this.readyState = FakeWebSocket.OPEN;
		this.emit("open", {});
	}

	close(): void {
		this.readyState = 3;
		this.emit("close", { code: 1000 });
	}

	private emit(type: string, event: unknown): void {
		for (const callback of this.listeners.get(type) ?? []) callback(event);
	}
}

await mockClientResource({
	admin: {
		workers: {
			list: () => Promise.resolve([{ id: "worker-1", stats: { active: 1, waiting: 0 } }]),
			listDownloadJobs: () =>
				Promise.resolve({ data: [{ id: "job-1", status: "processing" }], total: 1, page: 1, totalPages: 1, limit: 25 }),
		},
		settings: {
			getCacheStats: () => Promise.resolve({ memory: [{ entries: 1 }], disk: {} }),
			getResources: () => Promise.resolve({ config: { monitoringEnabled: true }, current: { cpu: 1 } }),
		},
	},
	playbackSessions: {
		listMine: () => Promise.resolve({ data: [{ sessionId: "session-1" }] }),
	},
	downloads: {
		list: () =>
			Promise.resolve({ data: [{ id: "job-1", status: "processing" }], quota: null, page: 1, limit: 25, total: 1, totalPages: 1 }),
		getDownloadStatus: (jobId: string) => Promise.resolve({ id: jobId, status: "processing" }),
	},
});

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { realtimeConnection, setRealtimeConnectionAllowed, useRealtimeConnected } = await import("@/client/hooks/use-realtime");
const { useWorkerStats } = await import("@/client/hooks/use-worker-stats");
const { useAdminCacheStats } = await import("@/client/hooks/use-admin-cache-stats");
const { useAdminResources } = await import("@/client/hooks/use-admin-resources");
const { useMyPlaybackSessions } = await import("@/client/hooks/use-playback-session");
const { useAdminDownloadJobs, useDownloadJobStatus, useUserDownloads } = await import("@/client/hooks/use-downloads");

const originalWebSocket = globalThis.WebSocket;

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
	FakeWebSocket.instances = [];
	globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
	cleanup();
	setRealtimeConnectionAllowed(false);
	globalThis.WebSocket = originalWebSocket;
	queryClient.clear();
	mock.restore();
});

afterAll(() => {
	unregisterDom();
});

function connectSocket(): FakeWebSocket {
	setRealtimeConnectionAllowed(true);
	realtimeConnection.connect();
	const socket = FakeWebSocket.instances.at(-1) as FakeWebSocket;
	act(() => socket.open());

	return socket;
}

interface FakeIntervalQuery {
	state: { fetchFailureCount: number; data: unknown };
}
type IntervalFn = (query: FakeIntervalQuery) => number | false;

function intervalAt(queryKey: readonly unknown[], data: unknown, fetchFailureCount: number): number | false {
	const query = queryClient.getQueryCache().find({ queryKey: [...queryKey] });
	const interval = (query?.options as { refetchInterval?: unknown } | undefined)?.refetchInterval as IntervalFn | undefined;
	expect(typeof interval).toBe("function");

	return (interval as IntervalFn)({ state: { fetchFailureCount, data } });
}

async function expectInterval(
	queryKey: readonly unknown[],
	data: unknown,
	fetchFailureCount: number,
	expected: number | false,
): Promise<void> {
	await waitFor(() => expect(intervalAt(queryKey, data, fetchFailureCount)).toBe(expected), { timeout: 3000 });
}

describe("useRealtimeConnected", () => {
	test("is false while idle and connecting, true only once the socket opens, and false again after close", async () => {
		const { result } = renderHook(() => useRealtimeConnected());

		expect(result.current).toBe(false);

		setRealtimeConnectionAllowed(true);
		realtimeConnection.connect();
		const socket = FakeWebSocket.instances.at(-1) as FakeWebSocket;
		expect(result.current).toBe(false);

		act(() => socket.open());
		await waitFor(() => expect(result.current).toBe(true));

		act(() => socket.close());
		await waitFor(() => expect(result.current).toBe(false));
	});
});

interface GatedCase {
	name: string;
	render: () => { result: { current: { data: unknown } } };
	queryKey: readonly unknown[];
	activeData: unknown;
	activeInterval: number | false;
}

const cases: GatedCase[] = [
	{
		name: "worker stats poll at 5 s while a worker is active",
		render: () => renderHook(() => useWorkerStats(), { wrapper }),
		queryKey: adminKeys.workers(),
		activeData: [{ stats: { active: 1, waiting: 0 } }],
		activeInterval: 5_000,
	},
	{
		name: "playback sessions poll at 15 s while a session runs",
		render: () => renderHook(() => useMyPlaybackSessions(), { wrapper }),
		queryKey: playbackSessionKeys.mine(),
		activeData: { data: [{ sessionId: "session-1" }] },
		activeInterval: 15_000,
	},
	{
		name: "downloads list never steady-polls; its failure safety net is offline-only",
		render: () => renderHook(() => useUserDownloads(), { wrapper }),
		queryKey: downloadKeys.listAll(),
		activeData: { data: [{ id: "job-1", status: "processing" }] },
		activeInterval: false,
	},
	{
		name: "download job status never steady-polls; its failure safety net is offline-only",
		render: () => renderHook(() => useDownloadJobStatus("job-1"), { wrapper }),
		queryKey: downloadKeys.status("job-1"),
		activeData: { id: "job-1", status: "processing" },
		activeInterval: false,
	},
	{
		name: "admin download jobs never steady-poll; their failure safety net is offline-only",
		render: () => renderHook(() => useAdminDownloadJobs({ page: 1 }), { wrapper }),
		queryKey: downloadKeys.adminJobs({ page: 1 }),
		activeData: { data: [{ id: "job-1", status: "processing" }] },
		activeInterval: false,
	},
];

describe("realtime-gated polling", () => {
	for (const gated of cases) {
		test(`${gated.name}: polls while disconnected, stops when connected, resumes on close`, async () => {
			const { result } = gated.render();
			await waitFor(() => expect(result.current.data).toBeDefined());

			// Idle (never connected): the offline fallback poll runs.
			expect(intervalAt(gated.queryKey, gated.activeData, 0)).toBe(gated.activeInterval);
			expect(intervalAt(gated.queryKey, gated.activeData, 2)).toBe(30_000);

			const socket = connectSocket();
			await expectInterval(gated.queryKey, gated.activeData, 0, false);
			// Even the failure safety net is off while connected: events refetch.
			await expectInterval(gated.queryKey, gated.activeData, 2, false);

			act(() => socket.close());
			await expectInterval(gated.queryKey, gated.activeData, 0, gated.activeInterval);
			await expectInterval(gated.queryKey, gated.activeData, 2, 30_000);
		});
	}
});

const ungatedCases: GatedCase[] = [
	{
		name: "cache stats keep polling at 30 s while caches are non-empty (memory/disk writers have no covering events)",
		render: () => renderHook(() => useAdminCacheStats(), { wrapper }),
		queryKey: adminKeys.cacheStats(),
		activeData: { memory: [{ entries: 1 }], disk: {} },
		activeInterval: 30_000,
	},
	{
		name: "resources keep polling at 15 s while monitoring produces samples (alerts fire only on threshold crossings)",
		render: () => renderHook(() => useAdminResources(), { wrapper }),
		queryKey: adminKeys.resources(24),
		activeData: { config: { monitoringEnabled: true }, current: { cpu: 1 } },
		activeInterval: 15_000,
	},
];

describe("polling for keys not fully covered by realtime events", () => {
	for (const ungated of ungatedCases) {
		test(`${ungated.name}: polls while disconnected AND while connected`, async () => {
			const { result } = ungated.render();
			await waitFor(() => expect(result.current.data).toBeDefined());

			expect(intervalAt(ungated.queryKey, ungated.activeData, 0)).toBe(ungated.activeInterval);
			expect(intervalAt(ungated.queryKey, ungated.activeData, 2)).toBe(30_000);

			const socket = connectSocket();
			// Connected does not stop the poll: no event carries every change.
			await expectInterval(ungated.queryKey, ungated.activeData, 0, ungated.activeInterval);
			await expectInterval(ungated.queryKey, ungated.activeData, 2, 30_000);

			act(() => socket.close());
			await expectInterval(ungated.queryKey, ungated.activeData, 0, ungated.activeInterval);
		});
	}
});
