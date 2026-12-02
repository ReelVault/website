/**
 * Wizard steps are component state, so a refresh after the admin account was
 * created (required flips to false) would otherwise lock the remaining optional
 * steps behind the "already done" screen. The index survives in sessionStorage —
 * per-tab, like the setup-complete flag in the root guard — and is cleared once
 * the wizard finishes.
 */
const SETUP_RESUMABLE_KEY = "reelvault:setup:resumable";

export function readResumableStep(): number {
	if (typeof window === "undefined") return 0;

	try {
		const parsed = Number.parseInt(window.sessionStorage.getItem(SETUP_RESUMABLE_KEY) ?? "", 10);

		return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
	} catch {
		return 0;
	}
}

export function writeResumableStep(step: number): void {
	if (typeof window === "undefined") return;

	try {
		window.sessionStorage.setItem(SETUP_RESUMABLE_KEY, String(step));
	} catch {
		// Privacy mode may reject storage — resume silently degrades.
	}
}

export function clearResumable(): void {
	if (typeof window === "undefined") return;

	try {
		window.sessionStorage.removeItem(SETUP_RESUMABLE_KEY);
	} catch {
		// Ignore — same as write.
	}
}
