/** The server reports a finished title as `watched` without a percentage. */
export function watchedPercent(status: { status: string; progressPercent: number | null }): number {
	if (status.status === "watched") return 100;
	if (status.status !== "in_progress" || status.progressPercent === null) return 0;

	return Math.min(Math.max(status.progressPercent, 0), 100);
}
