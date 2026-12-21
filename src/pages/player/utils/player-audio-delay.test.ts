import { beforeEach, describe, expect, it } from "bun:test";

import {
	adjustAudioDelay,
	applicableAudioDelay,
	formatAudioDelay,
	getAudioDelay,
	getServerAudioDelay,
	resetAudioDelayForMedia,
	setAudioDelay,
	snapAudioDelay,
} from "@/pages/player/utils/player-audio-delay";

function installSessionStorage(): Map<string, string> {
	const values = new Map<string, string>();
	const storage: Storage = {
		length: 0,
		clear: () => values.clear(),
		getItem: (key) => values.get(key) ?? null,
		key: (index) => [...values.keys()][index] ?? null,
		removeItem: (key) => values.delete(key),
		setItem: (key, value) => {
			values.set(key, value);
		},
	};
	Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true, writable: true });

	return values;
}

const sessionValues = installSessionStorage();

beforeEach(() => {
	sessionValues.clear();
	setAudioDelay(0);
});

describe("audio delay step math", () => {
	it("snaps to tenths and clamps to the supported range", () => {
		expect(snapAudioDelay(1.04)).toBe(1);
		expect(snapAudioDelay(1.06)).toBe(1.1);
		expect(snapAudioDelay(-0.26)).toBe(-0.3);
		expect(snapAudioDelay(5.4)).toBe(5);
		expect(snapAudioDelay(-6)).toBe(-5);
		expect(snapAudioDelay(Number.NaN)).toBe(0);
	});

	it("adjusts by one literal tenth from the current value", () => {
		expect(adjustAudioDelay(0.3, 0.1)).toBe(0.4);
		expect(adjustAudioDelay(0, -0.1)).toBe(-0.1);
		expect(adjustAudioDelay(4.95, 0.1)).toBe(5);
	});

	it("formats the signed value shown in the UI", () => {
		expect(formatAudioDelay(0)).toBe("0.0s");
		expect(formatAudioDelay(1.2)).toBe("+1.2s");
		expect(formatAudioDelay(-0.5)).toBe("-0.5s");
	});

	it("applies only non-negative delay because a DelayNode cannot play audio early", () => {
		expect(applicableAudioDelay(2.5)).toBe(2.5);
		expect(applicableAudioDelay(-2.5)).toBe(0);
	});
});

describe("audio delay lifetime", () => {
	it("survives within the browser session and never seeds from localStorage", () => {
		const localStorageValues = new Map<string, string>();
		Object.defineProperty(globalThis, "localStorage", {
			value: {
				getItem: (key: string) => localStorageValues.get(key) ?? null,
				setItem: (key: string, value: string) => localStorageValues.set(key, value),
			},
			configurable: true,
			writable: true,
		});
		localStorageValues.set("reelvault:player:audioDelay", "9");

		expect(getAudioDelay()).toBe(0);
		setAudioDelay(1.2);
		expect(getAudioDelay()).toBe(1.2);
		expect(sessionValues.get("reelvault:player:audioDelay")).toBe("1.2");
		expect(localStorageValues.has("reelvault:player:audioDelay")).toBe(true);
		expect(localStorageValues.get("reelvault:player:audioDelay")).toBe("9");
		expect(getServerAudioDelay()).toBe(0);
	});

	it("resets on a new media file but keeps the value for the same source", () => {
		resetAudioDelayForMedia("media-1");
		setAudioDelay(2.3);
		resetAudioDelayForMedia("media-1");
		expect(getAudioDelay()).toBe(2.3);

		resetAudioDelayForMedia("media-2");
		expect(getAudioDelay()).toBe(0);
	});
});
