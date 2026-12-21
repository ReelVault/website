import { describe, expect, test } from "bun:test";

import { applyRecoveryProgress, createHlsRecoveryState, type HlsRecoveryState, planHlsRecovery } from "./hls-recovery-policy";

/** The fatal-error recovery policy: bounded hls.js escalation, reset only by real progress. */
describe("planHlsRecovery", () => {
	test("network: startLoad once, then reconnect while stuck at the same position", () => {
		const first = planHlsRecovery("network", createHlsRecoveryState(), 100);

		expect(first.action).toBe("startLoad");
		expect(first.state).toEqual({ networkAttempts: 1, mediaAttempts: 0, networkErrorPosition: 100, mediaErrorPosition: null });

		const second = planHlsRecovery("network", first.state, 100);

		expect(second.action).toBe("reconnect");
		expect(second.state.networkAttempts).toBe(1);
		expect(second.state.networkErrorPosition).toBe(100);
	});

	test("media: recover, then swapAndRecover, then reconnect while stuck at the same position", () => {
		const first = planHlsRecovery("media", createHlsRecoveryState(), 42);

		expect(first.action).toBe("recover");
		expect(first.state.mediaAttempts).toBe(1);

		const second = planHlsRecovery("media", first.state, 42);

		expect(second.action).toBe("swapAndRecover");
		expect(second.state.mediaAttempts).toBe(2);

		const third = planHlsRecovery("media", second.state, 42);

		expect(third.action).toBe("reconnect");
		expect(third.state.mediaAttempts).toBe(2);
		expect(third.state.mediaErrorPosition).toBe(42);
	});

	test("network and media counters escalate independently", () => {
		const afterMedia = planHlsRecovery("media", createHlsRecoveryState(), 10).state;
		const afterNetwork = planHlsRecovery("network", afterMedia, 10);

		expect(afterNetwork.action).toBe("startLoad");
		expect(afterNetwork.state).toEqual({ networkAttempts: 1, mediaAttempts: 1, networkErrorPosition: 10, mediaErrorPosition: 10 });
	});
});

describe("applyRecoveryProgress", () => {
	test("no reset without 5 s of progress past the error anchor", () => {
		const errored = planHlsRecovery("media", createHlsRecoveryState(), 100).state;

		expect(applyRecoveryProgress(errored, 100)).toBe(errored);
		expect(applyRecoveryProgress(errored, 104.9)).toBe(errored);
		// Stuck in place: a `timeupdate` alone must not reset the counter.
		expect(applyRecoveryProgress(errored, 99)).toBe(errored);
	});

	test("resets at exactly +5 s and clears the anchor", () => {
		const errored = planHlsRecovery("network", createHlsRecoveryState(), 100).state;
		const reset = applyRecoveryProgress(errored, 105);

		expect(reset).toEqual({ networkAttempts: 0, mediaAttempts: 0, networkErrorPosition: null, mediaErrorPosition: null });
	});

	test("each kind resets only against its own anchor", () => {
		let state: HlsRecoveryState = planHlsRecovery("media", createHlsRecoveryState(), 100).state;
		state = planHlsRecovery("network", state, 103).state;

		const atMediaReset = applyRecoveryProgress(state, 105);

		expect(atMediaReset.mediaAttempts).toBe(0);
		expect(atMediaReset.mediaErrorPosition).toBeNull();
		expect(atMediaReset.networkAttempts).toBe(1);
		expect(atMediaReset.networkErrorPosition).toBe(103);
	});

	test("a recovered error earns the full escalation budget again after progress", () => {
		const errored = planHlsRecovery("media", createHlsRecoveryState(), 100).state;
		const recovered = applyRecoveryProgress(errored, 120);

		expect(planHlsRecovery("media", recovered, 120).action).toBe("recover");
	});
});

describe("recovery sequences", () => {
	test("a decode loop with a stray timeupdate between errors still escalates to reconnect", () => {
		let state = createHlsRecoveryState();
		const actions: string[] = [];

		for (const position of [100, 101, 102]) {
			const plan = planHlsRecovery("media", state, position);
			actions.push(plan.action);
			state = plan.state;
			// One second of playback between errors — not progress enough to reset.
			state = applyRecoveryProgress(state, position + 1);
		}

		expect(actions).toEqual(["recover", "swapAndRecover", "reconnect"]);
	});
});
