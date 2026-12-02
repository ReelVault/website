/**
 * Screen-reader announcements for discrete player changes (track/quality switches,
 * resume position, errors). Deliberately not connected to the playhead: position
 * updates fire several times a second and would flood a live region.
 */
export interface Announcement {
	id: number;
	text: string;
}

let listeners: Array<(announcement: Announcement) => void> = [];
let announcementId = 0;
let lastText = "";
let lastAt = 0;

export function announcePlayerChange(text: string) {
	const now = Date.now();
	// The same switch can be reported by both a menu and a keyboard shortcut in
	// the same tick — say it once, then allow a repeat after a short pause.
	if (text === lastText && now - lastAt < 500) return;

	lastText = text;
	lastAt = now;
	const announcement = { id: ++announcementId, text };
	for (const listener of listeners) listener(announcement);
}

export function subscribePlayerAnnouncements(listener: (announcement: Announcement) => void): () => void {
	listeners.push(listener);

	return () => {
		listeners = listeners.filter((current) => current !== listener);
	};
}
