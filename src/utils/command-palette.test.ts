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

	test("filtering folds diacritics on both the query and the label", () => {
		const polishCommands: PaletteCommand[] = [
			{ id: "playback", label: "Odtwórz / wstrzymaj", group: "player", run: noopCleanup },
			{
				id: "watched",
				label: "Oznacz bieżący tytuł jako obejrzany",
				group: "title",
				keywords: "watched complete obejrzany ukonczone",
				run: noopCleanup,
			},
			{ id: "palette-title", label: "Paleta poleceń", group: "navigation", run: noopCleanup },
		];

		expect(filterPaletteCommands(polishCommands, "odtworz").map((command) => command.id)).toEqual(["playback"]);
		expect(filterPaletteCommands(polishCommands, "obejrzany").map((command) => command.id)).toEqual(["watched"]);
		expect(filterPaletteCommands(polishCommands, "ukonczone").map((command) => command.id)).toEqual(["watched"]);
		expect(filterPaletteCommands(polishCommands, "ukończone").map((command) => command.id)).toEqual(["watched"]);
		expect(filterPaletteCommands(polishCommands, "polecen").map((command) => command.id)).toEqual(["palette-title"]);
	});

	test("arrow selection wraps and an empty result stays at zero", () => {
		expect(movePaletteSelection(0, 3, -1)).toBe(2);
		expect(movePaletteSelection(2, 3, 1)).toBe(0);
		expect(movePaletteSelection(1, 0, 1)).toBe(0);
	});
});
