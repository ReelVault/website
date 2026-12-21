import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Equalizer presets announce the active one to assistive technology, not only visually. */

ensureDom();
overwriteGetLocale(() => "en");

const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
	value: {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => {
			storage.set(key, value);
		},
		removeItem: (key: string) => {
			storage.delete(key);
		},
	},
	configurable: true,
});

await mock.module("@/pages/player/player-context", () => ({
	usePlayerActions: () => ({ videoRef: { current: null } }),
	usePlayerVolume: () => ({ volume: 1 }),
}));

const { EQUALIZER_PRESETS, saveStoredEqualizerConfig } = await import("@/pages/player/utils/player-audio-boost");
const { PlayerEqualizerPanel } = await import("@/pages/player/components/player-equalizer-panel");
const { cleanup, render } = await import("@testing-library/react");

afterEach(() => {
	cleanup();
	storage.clear();
});
registerDomSuite();

describe("player equalizer panel presets", () => {
	test("the active preset is pressed and the others are not", () => {
		const active = EQUALIZER_PRESETS[1];
		const idle = EQUALIZER_PRESETS[0];
		expect(active && idle).toBeTruthy();
		if (!(active && idle)) return;

		saveStoredEqualizerConfig({ preset: active.id, gains: [...active.gains], compressorEnabled: active.compressor });

		const view = render(<PlayerEqualizerPanel />);

		expect(view.getByRole("button", { name: new RegExp(active.label) }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByRole("button", { name: new RegExp(idle.label) }).getAttribute("aria-pressed")).toBe("false");
	});
});
