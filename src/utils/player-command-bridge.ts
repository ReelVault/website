export interface PlayerPaletteCommands {
	/** Labels come from the player's own state, so disabled commands can be omitted. */
	togglePlayback: () => void;
	toggleSubtitles?: () => void;
	hasSubtitles: boolean;
}

const listeners = new Set<() => void>();
let commands: PlayerPaletteCommands | null = null;

function emit(): void {
	for (const listener of listeners) listener();
}

/** The player registers commands while mounted; the palette never imports player code. */
export function setPlayerPaletteCommands(next: PlayerPaletteCommands | null): void {
	if (commands === next) return;
	commands = next;
	emit();
}

export function getPlayerPaletteCommands(): PlayerPaletteCommands | null {
	return commands;
}

export function subscribePlayerPaletteCommands(listener: () => void): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}
