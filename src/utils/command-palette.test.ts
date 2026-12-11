import { describe, expect, test } from "bun:test";
import { noopCleanup } from "@/lib/detach";
import { filterPaletteCommands, groupPaletteCommands, movePaletteSelection, type PaletteCommand } from "@/utils/command-palette";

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
