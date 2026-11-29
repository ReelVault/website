import type { LibraryHealth, LibraryPathHealth } from "@reelvault/sdk";

/** A path is unusable when it is gone from disk or the live watcher gave up on it. */
export function isInvalidLibraryPath(path: LibraryPathHealth): boolean {
	return !path.exists || path.watchStatus === "unwatchable";
}

export function libraryPathHealthById(health: LibraryHealth | undefined): ReadonlyMap<string, LibraryPathHealth> {
	return new Map((health?.paths ?? []).map((path) => [path.pathId, path]));
}

export function invalidLibraryPathCount(health: LibraryHealth | undefined): number {
	return (health?.paths ?? []).filter((path) => isInvalidLibraryPath(path)).length;
}

export function invalidLibraryPathIds(health: LibraryHealth | undefined): ReadonlySet<string> {
	return new Set((health?.paths ?? []).filter((path) => isInvalidLibraryPath(path)).map((path) => path.pathId));
}

export function libraryHealthByLibraryId(healths: readonly LibraryHealth[]): ReadonlyMap<string, LibraryHealth> {
	return new Map(healths.map((health) => [health.libraryId, health]));
}
