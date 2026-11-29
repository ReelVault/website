import { describe, expect, test } from "bun:test";
import { noopCleanup } from "@/lib/detach";
import { filterPaletteCommands, groupPaletteCommands, movePaletteSelection, type PaletteCommand } from "@/utils/command-palette";
import { getCommandPaletteOpen, setCommandPaletteOpen, subscribeCommandPalette, toggleCommandPalette } from "@/utils/command-palette-store";
import { getPlayerPaletteCommands, setPlayerPaletteCommands, subscribePlayerPaletteCommands } from "@/utils/player-command-bridge";

const commands: PaletteCommand[] = [
	{ id: "home", label: "Dashboard", group: "navigation", keywords: "home", run: noopCleanup },
	{ id: "library", label: "Open library: Movies 4K", group: "libraries", run: noopCleanup },
	{ id: "search", label: "Search for dragons", group: "search", run: noopCleanup },
];

describe("command palette filtering and keyboard navigation", () => {
	test("filtering matches labels, keywords and groups without reordering", () => {
		expect(filterPaletteCommands(commands, "").map((command) => command.id)).toEqual(["home", "library", "search"]);
		expect(filterPaletteCommands(commands, "  MOVIES ").map((command) => command.id)).toEqual(["library"]);
		expect(filterPaletteCommands(commands, "home").map((command) => command.id)).toEqual(["home"]);
		expect(filterPaletteCommands(commands, "navigation").map((command) => command.id)).toEqual(["home"]);
		expect(filterPaletteCommands(commands, "navigate")).toEqual([]);
	});

	test("grouping preserves command order within each group", () => {
		expect(groupPaletteCommands(commands).map((group) => [group.group, group.commands.map((command) => command.id)])).toEqual([
			["navigation", ["home"]],
			["libraries", ["library"]],
			["search", ["search"]],
		]);
	});

	test("arrow selection wraps and an empty result stays at zero", () => {
		expect(movePaletteSelection(0, 3, -1)).toBe(2);
		expect(movePaletteSelection(2, 3, 1)).toBe(0);
		expect(movePaletteSelection(1, 0, 1)).toBe(0);
	});
});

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
