import { afterEach, describe, expect, mock, test } from "bun:test";
import type { MetadataState } from "@reelvault/sdk";

/**
 * The shared 25 ms batch must survive a profile switch: resetting between two
 * schedule waves cancels the first timer, so the stale callback can never
 * drain the new batch's ids and settle it with an empty map.
 */

const requests: string[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		metadata: {
			getAll: (query: { metadataIds?: string }) => {
				requests.push(query.metadataIds ?? "");
				const ids = (query.metadataIds ?? "").split(",").filter(Boolean);

				return Promise.resolve({
					data: ids.map((id) => ({ id, state: { status: "unwatched" } as unknown as MetadataState })),
				});
			},
		},
	},
}));

const { resetMetadataStateBatch, scheduleMetadataStates } = await import("@/client/hooks/metadata-state");

afterEach(() => {
	resetMetadataStateBatch();
	requests.length = 0;
});

describe("shared metadata-state batch", () => {
	test("ids scheduled inside one window share a single request", async () => {
		const first = scheduleMetadataStates("title-a");
		const second = scheduleMetadataStates("title-b");

		const states = await first;

		expect(second).toBe(first);
		expect([...states.keys()]).toEqual(["title-a", "title-b"]);
		expect(requests).toEqual(["title-a,title-b"]);
	});

	test("a reset between waves cancels the old timer instead of stealing the new batch's ids", async () => {
		const abandoned = scheduleMetadataStates("old-title");
		resetMetadataStateBatch();
		const current = scheduleMetadataStates("new-title");

		const [abandonedStates, currentStates] = await Promise.all([abandoned, current]);

		expect(abandonedStates.size).toBe(0);
		expect([...currentStates.keys()]).toEqual(["new-title"]);
		expect(requests).toEqual(["new-title"]);
	});
});
