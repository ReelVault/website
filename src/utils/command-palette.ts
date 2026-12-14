export const PALETTE_COMMAND_GROUPS = ["navigation", "libraries", "search", "discover", "title", "player"] as const;

export type PaletteCommandGroup = (typeof PALETTE_COMMAND_GROUPS)[number];

export interface PaletteCommand {
	id: string;
	label: string;
	group: PaletteCommandGroup;
	/** Extra searchable words that are not shown in the label. */
	keywords?: string;
	run: () => void;
}

const DIACRITIC_MARKS = /\p{Diacritic}/gu;

/** Lowercase with combining diacritic marks removed, so queries match labels with or without them. */
function normalized(value: string): string {
	return value.normalize("NFD").replace(DIACRITIC_MARKS, "").toLocaleLowerCase().trim();
}

/** Matches labels, group names and keywords; the order of commands is preserved. */
export function filterPaletteCommands(commands: readonly PaletteCommand[], query: string): PaletteCommand[] {
	const needle = normalized(query);
	if (needle === "") return [...commands];

	return commands.filter((command) =>
		[command.label, command.group, command.keywords ?? ""].some((field) => normalized(field).includes(needle)),
	);
}

/** Arrow navigation wraps around; an empty result set keeps the selection at zero. */
export function movePaletteSelection(current: number, length: number, direction: -1 | 1): number {
	if (length <= 0) return 0;

	return (((current + direction) % length) + length) % length;
}

export function groupPaletteCommands(
	commands: readonly PaletteCommand[],
): Array<{ group: PaletteCommandGroup; commands: PaletteCommand[] }> {
	const groups: Array<{ group: PaletteCommandGroup; commands: PaletteCommand[] }> = [];

	for (const command of commands) {
		let bucket = groups.find((entry) => entry.group === command.group);
		if (!bucket) {
			bucket = { group: command.group, commands: [] };
			groups.push(bucket);
		}
		bucket.commands.push(command);
	}

	return groups;
}
