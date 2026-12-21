import { describe, expect, test } from "bun:test";

import { noopCleanup } from "@/lib/detach";
import { getPlayerPaletteCommands, setPlayerPaletteCommands, subscribePlayerPaletteCommands } from "@/utils/player-command-bridge";

describe("command palette state stores", () => {
	test("player commands register and unregister", () => {
		let notifications = 0;
		const unsubscribe = subscribePlayerPaletteCommands(() => {
			notifications++;
		});
		const playerCommands = { togglePlayback: noopCleanup, hasSubtitles: true };

		setPlayerPaletteCommands(playerCommands);
		expect(getPlayerPaletteCommands()).toBe(playerCommands);
		setPlayerPaletteCommands(null);
		expect(getPlayerPaletteCommands()).toBeNull();
		expect(notifications).toBe(2);

		unsubscribe();
	});
});
