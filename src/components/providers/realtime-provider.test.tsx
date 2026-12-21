import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { TranscodeProgressResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { realtimeConnection, setRealtimeConnectionAllowed } from "@/client/hooks/use-realtime";
import {
	adminKeys,
	adminSettingsKeys,
	downloadKeys,
	libraryKeys,
	mePlaybackKeys,
	playbackSessionKeys,
	seasonKeys,
	viewerKeys,
} from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Download, library-scan and transcode progress arrive as realtime events and
 * drive the matching cache entries, so those views no longer poll.
 */

ensureDom();
overwriteGetLocale(() => "en");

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

	receive(data: string): void {
		this.emit("message", { data });
	}

	close(): void {
		this.readyState = 3;
		this.emit("close", { code: 1000 });
	}

	private emit(type: string, event: unknown): void {
		for (const callback of this.listeners.get(type) ?? []) callback(event);
	}
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	useLocation: () => false,
}));

const currentProfile = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...currentProfile,
	useCurrentUser: () => ({ profile: { id: "profile-1" }, isAuthenticated: true, isLoading: false }),
}));

await mock.module("@/client/hooks/use-admin-maintenance", () => ({
	useMaintenanceProgress: () => null,
	isActiveMaintenance: () => false,
	maintenanceInvalidationKeys: () => [],
	pollMaintenanceStatus: () => Promise.resolve(),
	publishMaintenanceProgress: () => undefined,
}));

const { act, cleanup, render, waitFor } = await import("@testing-library/react");
const { RealtimeProvider } = await import("@/components/providers/realtime-provider");

const originalWebSocket = globalThis.WebSocket;
let seq = 0;

function frame(type: string, data: unknown): string {
	seq += 1;

	return JSON.stringify({ version: 1, type, seq, timestamp: "2023-11-14T22:13:20.000Z", data });
}

beforeEach(() => {
	FakeWebSocket.instances = [];
	globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
	setRealtimeConnectionAllowed(true);
});

afterEach(() => {
	cleanup();
	setRealtimeConnectionAllowed(false);
	globalThis.WebSocket = originalWebSocket;
	mock.restore();
});

afterAll(() => {
	unregisterDom();
});

function renderProvider() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const invalidations = spyOn(queryClient, "invalidateQueries");
	const view = render(
		<QueryClientProvider client={queryClient}>
			<RealtimeProvider>
				<div>app shell</div>
			</RealtimeProvider>
		</QueryClientProvider>,
	);
	const socket = FakeWebSocket.instances[0] as FakeWebSocket;
	socket.open();

	return { queryClient, invalidations, view, socket };
}

describe("realtime provider progress events", () => {
	test("a download progress event patches cached pages, quota, admin jobs and job status without invalidating downloads", async () => {
		const { invalidations, queryClient, socket } = renderProvider();
		const listKey = downloadKeys.listParams({ page: 1, limit: 25 });
		const otherPageKey = downloadKeys.listParams({ page: 2, limit: 25 });
		const adminKey = downloadKeys.adminJobs({ page: 1 });
		const statusKey = downloadKeys.status("job-1");
		const quota = { usedBytes: 345, maxBytes: 999 };
		const otherPage = {
			page: 2,
			limit: 25,
			total: 1,
			totalPages: 2,
			hasMore: false,
			quota,
			data: [{ id: "job-3", progressPercent: 5, status: "processing" }],
		};
		queryClient.setQueryData(listKey, {
			page: 1,
			limit: 25,
			total: 2,
			totalPages: 1,
			hasMore: false,
			quota,
			data: [
				{ id: "job-1", progressPercent: 0, status: "pending" },
				{ id: "job-2", progressPercent: 10, status: "processing" },
			],
		});
		queryClient.setQueryData(otherPageKey, otherPage);
		queryClient.setQueryData(adminKey, {
			page: 1,
			limit: 25,
			total: 1,
			totalPages: 1,
			hasMore: false,
			counts: { pending: 1, processing: 0, completed: 0, failed: 0, cancelled: 0 },
			data: [{ id: "job-1", progressPercent: 0, status: "pending" }],
		});
		queryClient.setQueryData(statusKey, { id: "job-1", progressPercent: 0, status: "pending" });

		act(() => socket.receive(frame("download:progress", { jobId: "job-1", percent: 42, state: "processing" })));

		expect(queryClient.getQueryData(listKey)).toMatchObject({
			quota,
			data: [
				{ id: "job-1", progressPercent: 42, status: "processing" },
				{ id: "job-2", progressPercent: 10, status: "processing" },
			],
		});
		expect(queryClient.getQueryData(otherPageKey)).toBe(otherPage);
		expect(queryClient.getQueryData(adminKey)).toMatchObject({
			counts: { pending: 1, processing: 0, completed: 0, failed: 0, cancelled: 0 },
			data: [{ id: "job-1", progressPercent: 42, status: "processing" }],
		});
		expect(queryClient.getQueryData(statusKey)).toMatchObject({ id: "job-1", progressPercent: 42, status: "processing" });

		await new Promise((resolve) => {
			setTimeout(resolve, 500);
		});
		expect(invalidations).not.toHaveBeenCalledWith({ queryKey: downloadKeys.all });
		expect(invalidations).not.toHaveBeenCalled();
	});

	test("a download progress event with no cached entry stays safe and creates nothing", async () => {
		const { invalidations, queryClient, socket } = renderProvider();

		act(() => socket.receive(frame("download:progress", { jobId: "job-missing", percent: 42, state: "processing" })));

		expect(queryClient.getQueryData(downloadKeys.status("job-missing"))).toBeUndefined();
		expect(queryClient.getQueryCache().findAll({ queryKey: downloadKeys.all })).toEqual([]);
		await new Promise((resolve) => {
			setTimeout(resolve, 500);
		});
		expect(invalidations).not.toHaveBeenCalled();
	});

	test("a download updated event invalidates the download keys", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("download:updated", { jobId: "job-1", state: "completed" })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: downloadKeys.all }), { timeout: 3000 });
	});

	test("a library scan started event invalidates the scan-progress key", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("library:scan:started", { libraryId: "lib-1" })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: libraryKeys.scanProgress() }), { timeout: 3000 });
	});

	test("worker failure and creation events invalidate the operations keys", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("worker:job:failed", { jobId: "job-1", workerId: "scan", type: "library-scan", errorCode: "boom" })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.workerOperationPrefix() }), { timeout: 3000 });

		act(() => socket.receive(frame("worker:operation:created", { operationId: "op-1", type: "library-scan", status: "queued" })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.workerOperations() }), { timeout: 3000 });
	});

	test("a worker progress event invalidates the operations list and the single-operation prefix", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("worker:progress", { jobId: "job-1", operationId: "op-1", workerId: "scan", percent: 40 })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.workerOperations() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.workerOperationPrefix() }), { timeout: 3000 });
	});

	test("a playback progress event invalidates progress, continue-watching and season progress", async () => {
		const { invalidations, socket } = renderProvider();

		act(() =>
			socket.receive(frame("playback:progress:updated", { mediaFileId: "file-1", position: 120, duration: 600, completed: false })),
		);

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: mePlaybackKeys.progressAll() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: mePlaybackKeys.continueWatching() }), { timeout: 3000 });
		// Per-season watched counts change with the same progress, so they refresh too.
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: seasonKeys.progressAll() }), { timeout: 3000 });
	});

	test("system resource events invalidate the resources prefix", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("system.resource_alert", { cpu: 99 })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.resources() }), { timeout: 3000 });

		act(() => socket.receive(frame("system.rescue_state", { active: true })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.resources() }), { timeout: 3000 });
	});

	test("a settings change also invalidates the announcement slices (viewer and admin editor)", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("settings:changed", { keys: ["system.announcement"], updatedAt: "2023-11-14T22:13:20.000Z" })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminSettingsKeys.all }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.announcement() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.announcement() }), { timeout: 3000 });
	});

	test("a settings change also invalidates the viewer capability slices (permissions, server)", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("settings:changed", { keys: ["system.downloads"], updatedAt: "2023-11-14T22:13:20.000Z" })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.permissions() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.server() }), { timeout: 3000 });
		// Navigation does not depend on system settings and stays untouched.
		expect(invalidations).not.toHaveBeenCalledWith({ queryKey: viewerKeys.navigation() });
	});

	test("a library scan progress event invalidates the scan-progress key", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(frame("library:scan:progress", { libraryId: "lib-1", percent: 10 })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: libraryKeys.scanProgress() }), { timeout: 3000 });
	});

	test("a reconnect refetches the active queries so data missed during the drop is refreshed", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.close());
		act(() => realtimeConnection.connect());
		const reopened = FakeWebSocket.instances.at(-1) as FakeWebSocket;
		act(() => reopened.open());

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ type: "active" }), { timeout: 3000 });
	});

	test("a resync reset refetches the caches realtime events feed", async () => {
		const { invalidations, socket } = renderProvider();

		act(() => socket.receive(JSON.stringify({ type: "resync.reset", version: 1, seq: 999 })));

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: downloadKeys.all }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.workers() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.cacheStats() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: adminKeys.resources() }), { timeout: 3000 });
		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: playbackSessionKeys.mine() }), { timeout: 3000 });
	});

	test("a transcode progress event writes the session cache entry directly", () => {
		const { queryClient, socket } = renderProvider();
		const payload: TranscodeProgressResponse = {
			sessionId: "session-1",
			mediaFileId: "file-1",
			state: "transcoding",
			active: true,
			segmentDuration: 4,
			segments: 10,
			transcodedSeconds: 40,
			transcodedUntil: 40,
			duration: 600,
			remainingSeconds: 560,
			progressPercent: 6.7,
			ranges: [],
		};

		act(() => socket.receive(frame("playback:transcode:progress", payload)));

		expect(queryClient.getQueryData(playbackSessionKeys.transcodeProgress("session-1"))).toEqual(payload);
	});
});
