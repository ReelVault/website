const listeners = new Set<() => void>();
let isOpen = false;

function emit(): void {
	for (const listener of listeners) listener();
}

export function getCommandPaletteOpen(): boolean {
	return isOpen;
}

export function setCommandPaletteOpen(open: boolean): void {
	if (isOpen === open) return;
	isOpen = open;
	emit();
}

export function toggleCommandPalette(): void {
	setCommandPaletteOpen(!isOpen);
}

export function subscribeCommandPalette(listener: () => void): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}
