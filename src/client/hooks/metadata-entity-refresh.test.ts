import { afterAll, beforeEach, describe, expect, it, mock, test } from "bun:test";

import { QueryClient } from "@tanstack/react-query";

import { episodeKeys, mePlaybackKeys, metadataKeys, viewerKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Per-title invalidation must touch exactly the targeted titles' queries (plus
 * the admin list) — never the domain-wide `metadataKeys.all` blast that
 * refetched every cached grid/rail for a single-title write. The artwork
 * refresh answers 202 (queued): success may only be claimed once the
 * operation completes, and a status endpoint that keeps failing must end the
 * wait as a failure instead of pending for the whole poll budget.
 */

const toasts: Array<{ level: string; message: string }> = [];
await mock.module("@/utils/toast-facade", () => ({
	toast: {
		success: (message: string) => {
			toasts.push({ level: "success", message });
		},
		error: (message: string) => {
			toasts.push({ level: "error", message });
		},
		info: (message: string) => {
			toasts.push({ level: "info", message });
		},
	},
}));

let operationCalls = 0;
let operationImpl: (operationId: string) => Promise<unknown> = () => Promise.resolve({ status: "completed" });

overwriteGetLocale(() => "en");

await mockClientResource({
	metadata: {
		refresh: (metadataId: string) => Promise.resolve({ success: true, operationId: `op-${metadataId}`, status: "pending" as const }),
	},
	admin: {
		workers: {
			getOperation: (operationId: string) => {
				operationCalls += 1;

				return operationImpl(operationId);
			},
		},
	},
});

afterAll(() => {
	mock.restore();
});

const { invalidateMetadataEntities, pollOperationUntilTerminal, refreshMetadataImagesEntity } =
	await import("@/client/hooks/metadata-entity-refresh");

beforeEach(() => {
	toasts.length = 0;
	operationCalls = 0;
	operationImpl = () => Promise.resolve({ status: "completed" });
});

const TITLE_A = "title-a";
const TITLE_B = "title-b";

function seededClient(): QueryClient {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	const seeded = [
		metadataKeys.byId(TITLE_A),
		metadataKeys.details(TITLE_A),
		metadataKeys.cast(TITLE_A),
		metadataKeys.related(TITLE_A),
		metadataKeys.adminEditor(TITLE_A),
		metadataKeys.cards([TITLE_A]),
		metadataKeys.cards([TITLE_B]),
		metadataKeys.admin(1, 20, ""),
		episodeKeys.byMetadata(TITLE_A, 500),
		mePlaybackKeys.titleStates(),
		metadataKeys.byId(TITLE_B),
		metadataKeys.details(TITLE_B),
		metadataKeys.library("library-1", "movie", 24, {}),
		viewerKeys.navigation(),
	];
	for (const queryKey of seeded) queryClient.setQueryData(queryKey, { seeded: true });

	return queryClient;
}

function isInvalidated(queryClient: QueryClient, queryKey: readonly unknown[]): boolean {
	return queryClient.getQueryState(queryKey)?.isInvalidated ?? false;
}

describe("invalidateMetadataEntities", () => {
	it("invalidates only the targeted title's queries plus the admin list", async () => {
		const queryClient = seededClient();

		await invalidateMetadataEntities(queryClient, [TITLE_A]);

		// The title's own shapes, cross-domain keys carrying its id, admin list.
		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.details(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.cast(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.related(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.adminEditor(TITLE_A))).toBe(true);
		// Poster-card sets carry the id inside one array segment, not as a segment itself.
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_A]))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.admin(1, 20, ""))).toBe(true);
		expect(isInvalidated(queryClient, episodeKeys.byMetadata(TITLE_A, 500))).toBe(true);
		// The shared card-state entry has no per-title segment; it invalidates explicitly.
		expect(isInvalidated(queryClient, mePlaybackKeys.titleStates())).toBe(true);

		// Other titles, id-less list keys and unrelated domains stay untouched.
		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_B))).toBe(false);
		expect(isInvalidated(queryClient, metadataKeys.details(TITLE_B))).toBe(false);
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_B]))).toBe(false);
		expect(isInvalidated(queryClient, metadataKeys.library("library-1", "movie", 24, {}))).toBe(false);
		expect(isInvalidated(queryClient, viewerKeys.navigation())).toBe(false);
	});

	it("covers several titles (merge sources plus target) in one pass", async () => {
		const queryClient = seededClient();

		await invalidateMetadataEntities(queryClient, [TITLE_A, TITLE_B]);

		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_B))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_A]))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_B]))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.library("library-1", "movie", 24, {}))).toBe(false);
	});
});

describe("pollOperationUntilTerminal", () => {
	test("a status read that always fails ends the wait unsettled after the failure budget, not the poll budget", async () => {
		operationImpl = () => Promise.reject(new Error("gone"));

		const result = await pollOperationUntilTerminal("op-1", { pollMs: 1, maxPolls: 150, maxConsecutiveFailures: 3 });

		expect(result).toEqual({ outcome: "unsettled" });
		expect(operationCalls).toBe(3);
	});

	test("a transient status failure followed by completion still settles as completed", async () => {
		let attempts = 0;
		operationImpl = () => {
			attempts += 1;

			return attempts < 3 ? Promise.reject(new Error("blip")) : Promise.resolve({ status: "completed" });
		};

		const result = await pollOperationUntilTerminal("op-1", { pollMs: 1, maxPolls: 150, maxConsecutiveFailures: 3 });

		expect(result).toEqual({ outcome: "terminal", status: "completed" });
		expect(operationCalls).toBe(3);
	});

	test("cancellation stops polling instead of waiting out the interval and settles as cancelled, not unsettled", async () => {
		let cancelled = false;
		operationImpl = () => {
			cancelled = true;

			return Promise.resolve({ status: "running" });
		};

		const result = await pollOperationUntilTerminal("op-1", { pollMs: 2_000, isCancelled: () => cancelled });

		expect(result).toEqual({ outcome: "cancelled" });
		expect(operationCalls).toBe(1);
	});
});

describe("refreshMetadataImagesEntity", () => {
	test("claims success only after the queued operation completes", async () => {
		operationImpl = () => Promise.resolve({ status: "completed" });

		await refreshMetadataImagesEntity(new QueryClient(), "m1");

		expect(toasts).toEqual([{ level: "success", message: "Artwork download forced." }]);
	});

	test("a failed operation is reported as a failure, never as forced", async () => {
		operationImpl = () => Promise.resolve({ status: "failed" });

		await refreshMetadataImagesEntity(new QueryClient(), "m1");

		expect(toasts.some((entry) => entry.level === "success")).toBe(false);
		expect(toasts.some((entry) => entry.level === "error")).toBe(true);
	});

	test("a cancelled wait stays silent: no failure toast for an operation that keeps running server-side", async () => {
		let cancelled = false;
		operationImpl = () => {
			cancelled = true;

			return Promise.resolve({ status: "running" });
		};

		await refreshMetadataImagesEntity(new QueryClient(), "m1", { pollMs: 2_000, isCancelled: () => cancelled });

		expect(toasts).toEqual([]);
	});

	test("cancellation while the last status read is in flight keeps a completed outcome silent", async () => {
		let cancelled = false;
		operationImpl = () => {
			cancelled = true;

			return Promise.resolve({ status: "completed" });
		};

		await refreshMetadataImagesEntity(new QueryClient(), "m1", { pollMs: 1, isCancelled: () => cancelled });

		expect(toasts).toEqual([]);
	});

	test("cancellation while the last status read is in flight keeps a failed outcome silent", async () => {
		let cancelled = false;
		operationImpl = () => {
			cancelled = true;

			return Promise.resolve({ status: "failed" });
		};

		await refreshMetadataImagesEntity(new QueryClient(), "m1", { pollMs: 1, isCancelled: () => cancelled });

		expect(toasts).toEqual([]);
	});

	test("queued announcement replaces the completion claim when completion is not announced", async () => {
		operationImpl = () => Promise.resolve({ status: "completed" });

		await refreshMetadataImagesEntity(new QueryClient(), "m1", { announceQueued: true, announceCompletion: false });

		expect(toasts).toEqual([{ level: "success", message: "Artwork refresh scheduled." }]);
	});
});
