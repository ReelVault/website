import { describe, expect, test } from "bun:test";

import { getCommandPaletteOpen, setCommandPaletteOpen, subscribeCommandPalette, toggleCommandPalette } from "@/utils/command-palette-store";

describe("command palette state stores", () => {
	test("open state notifies subscribers", () => {
		setCommandPaletteOpen(false);
		let notifications = 0;
		const unsubscribe = subscribeCommandPalette(() => {
			notifications++;
		});

		toggleCommandPalette();
		expect(getCommandPaletteOpen()).toBe(true);
		toggleCommandPalette();
		expect(getCommandPaletteOpen()).toBe(false);
		expect(notifications).toBe(2);

		unsubscribe();
		setCommandPaletteOpen(true);
		expect(notifications).toBe(2);
		setCommandPaletteOpen(false);
	});
});
