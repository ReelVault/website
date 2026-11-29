const DISMISSED_KEY = "reelvault:announcement:dismissed";

/** The id of the announcement the user closed; a new id makes the banner visible again. */
export function readDismissedAnnouncementId(): string | null {
	try {
		return localStorage.getItem(DISMISSED_KEY);
	} catch {
		return null;
	}
}

export function dismissAnnouncement(id: string): void {
	try {
		localStorage.setItem(DISMISSED_KEY, id);
	} catch {
		// Private browsing can block storage; the in-memory id still hides it for this session.
	}
}
