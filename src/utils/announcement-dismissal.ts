const DISMISSED_KEY = "reelvault:announcement:dismissed";

/**
 * The server reuses the id `announcement` for every banner, so the stored key
 * includes `updatedAt`: an edit (text, level, link or activation) is a new
 * revision and must be shown again, while a reload of the same one stays hidden.
 */
export function announcementRevision(id: string, updatedAt: string): string {
	return `${id}:${updatedAt}`;
}

export function readDismissedAnnouncementRevision(): string | null {
	try {
		return localStorage.getItem(DISMISSED_KEY);
	} catch {
		return null;
	}
}

export function dismissAnnouncementRevision(revision: string): void {
	try {
		localStorage.setItem(DISMISSED_KEY, revision);
	} catch {
		// Private browsing can block storage; the in-memory revision still hides it for this session.
	}
}
