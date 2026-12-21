import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import type { TrickplayFrame } from "@/pages/player/hooks/use-player-trickplay";
import { getStoredPreviewMode, storePreviewMode } from "@/pages/player/utils/player-preferences.storage";
import {
	DEFAULT_PREVIEW_MODE,
	MAX_PREFETCH_FRAMES,
	prefetchUrls,
	previewFrameKey,
	shouldUpdatePreview,
} from "@/pages/player/utils/player-preview";

const store = new Map<string, string>();
const originalWindow = globalThis.window;
const originalLocalStorage = globalThis.localStorage;

const frameAt = (url: string, x = 0): TrickplayFrame => ({ found: true, url, x, y: 0, width: 160, height: 90 });

beforeEach(() => {
	store.clear();
	globalThis.window = {} as unknown as Window & typeof globalThis;
	globalThis.localStorage = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => store.set(key, value),
		removeItem: (key: string) => store.delete(key),
	} as unknown as Storage;
});

afterEach(() => {
	globalThis.window = originalWindow;
	globalThis.localStorage = originalLocalStorage;
});

describe("preview mode storage", () => {
	test("defaults to filmstrip", () => {
		expect(DEFAULT_PREVIEW_MODE).toBe("filmstrip");
		expect(getStoredPreviewMode()).toBe("filmstrip");
	});

	test("round-trips a stored mode and ignores unknown values", () => {
		storePreviewMode("pause");
		expect(getStoredPreviewMode()).toBe("pause");

		store.set("reelvault:player:previewMode", "unknown");
		expect(getStoredPreviewMode()).toBe("filmstrip");
	});
});

describe("preview frame identity", () => {
	test("sprites at different offsets are different frames", () => {
		expect(previewFrameKey(frameAt("/a.jpg", 0))).toBe("/a.jpg#xywh=0,0,160,90");
		expect(previewFrameKey(frameAt("/a.jpg", 160))).not.toBe(previewFrameKey(frameAt("/a.jpg", 0)));
	});

	test("a missing frame has no identity", () => {
		expect(previewFrameKey({ found: false })).toBeNull();
		expect(previewFrameKey({ found: true })).toBeNull();
	});

	test("filmstrip changes on cue change; single keeps its first frame", () => {
		const first = previewFrameKey(frameAt("/a.jpg"));
		const second = previewFrameKey(frameAt("/b.jpg"));

		expect(shouldUpdatePreview("filmstrip", first, first)).toBe(false);
		expect(shouldUpdatePreview("filmstrip", first, second)).toBe(true);
		expect(shouldUpdatePreview("single", null, first)).toBe(true);
		expect(shouldUpdatePreview("single", first, second)).toBe(false);
		expect(shouldUpdatePreview("prefetch", first, second)).toBe(true);
		expect(shouldUpdatePreview("single", first, null)).toBe(false);
	});
});

describe("prefetch request cap", () => {
	test("deduplicates sprite urls and stops at the cap", () => {
		const frames = Array.from({ length: 10 }, (_, index) => frameAt(`/sprite-${index % 2}.jpg`, index * 160));

		expect(prefetchUrls(frames)).toEqual(["/sprite-0.jpg", "/sprite-1.jpg"]);
		expect(prefetchUrls(frames.map((_, index) => frameAt(`/sprite-${index}.jpg`))).length).toBe(MAX_PREFETCH_FRAMES);
	});

	test("skips frames without a sprite", () => {
		expect(prefetchUrls([{ found: false }, { found: true }, frameAt("/a.jpg")])).toEqual(["/a.jpg"]);
	});
});
