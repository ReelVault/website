import { describe, expect, test } from "bun:test";

import { createPlayerTimeStore } from "@/pages/player/utils/player-time-store";

/** The store is the single playhead authority: pending ticks are readable immediately, published values never drift backwards. */

describe("player time store", () => {
	test("set publishes the time and notifies subscribers once per change", () => {
		const store = createPlayerTimeStore(100);
		let notifications = 0;
		store.subscribe(() => {
			notifications += 1;
		});

		store.set(10);
		store.set(10);
		store.set(20);

		expect(notifications).toBe(2);
		expect(store.getSnapshot().currentTime).toBe(20);
		expect(store.getTime()).toBe(20);
	});

	test("setPending moves the authoritative time without notifying, and the next set publishes it", () => {
		const store = createPlayerTimeStore(100);
		let notifications = 0;
		store.subscribe(() => {
			notifications += 1;
		});

		store.setPending(42);

		expect(store.getTime()).toBe(42);
		expect(store.getSnapshot().currentTime).toBe(0);
		expect(notifications).toBe(0);

		// The controller's rAF flush routes through set(getTime()) — the pending
		// value must publish even though it already is the authoritative time.
		store.set(store.getTime());

		expect(store.getSnapshot().currentTime).toBe(42);
		expect(notifications).toBe(1);
	});

	test("a seek after a pending tick wins: publishing the authoritative time cannot rewind to the stale tick", () => {
		const store = createPlayerTimeStore(100);
		store.setPending(10);
		store.set(50);

		store.set(store.getTime());

		expect(store.getSnapshot().currentTime).toBe(50);
		expect(store.getTime()).toBe(50);
	});

	test("progress reads see the pending position before the frame publishes", () => {
		const store = createPlayerTimeStore(100);
		store.set(5);
		store.setPending(7.5);

		expect(store.getTime()).toBe(7.5);
		expect(store.getSnapshot().currentTime).toBe(5);
	});
});
