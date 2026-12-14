import { describe, expect, it } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { episodeKeys, mePlaybackKeys, metadataKeys, viewerKeys } from "@/client/utils/query-keys";
import { invalidateMetadataEntities } from "./metadata-entity-refresh";

/**
 * Per-title invalidation must touch exactly the targeted titles' queries (plus
 * the admin list) — never the domain-wide `metadataKeys.all` blast that
 * refetched every cached grid/rail for a single-title write.
 */

const TITLE_A = "title-a";
const TITLE_B = "title-b";

function seededClient(): QueryClient {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	const seeded = [
		metadataKeys.byId(TITLE_A),
		metadataKeys.details(TITLE_A),
		metadataKeys.cast(TITLE_A),
		metadataKeys.related(TITLE_A),
		metadataKeys.adminEditor(TITLE_A),
		metadataKeys.cards([TITLE_A]),
		metadataKeys.cards([TITLE_B]),
		metadataKeys.admin(1, 20, ""),
		episodeKeys.byMetadata(TITLE_A, 500),
		mePlaybackKeys.titleStates(),
		metadataKeys.byId(TITLE_B),
		metadataKeys.details(TITLE_B),
		metadataKeys.library("library-1", "movie", 24, {}),
		viewerKeys.navigation(),
	];
	for (const queryKey of seeded) queryClient.setQueryData(queryKey, { seeded: true });

	return queryClient;
}

function isInvalidated(queryClient: QueryClient, queryKey: readonly unknown[]): boolean {
	return queryClient.getQueryState(queryKey)?.isInvalidated ?? false;
}

describe("invalidateMetadataEntities", () => {
	it("invalidates only the targeted title's queries plus the admin list", async () => {
		const queryClient = seededClient();

		await invalidateMetadataEntities(queryClient, [TITLE_A]);

		// The title's own shapes, cross-domain keys carrying its id, admin list.
		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.details(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.cast(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.related(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.adminEditor(TITLE_A))).toBe(true);
		// Poster-card sets carry the id inside one array segment, not as a segment itself.
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_A]))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.admin(1, 20, ""))).toBe(true);
		expect(isInvalidated(queryClient, episodeKeys.byMetadata(TITLE_A, 500))).toBe(true);
		// The shared card-state entry has no per-title segment; it invalidates explicitly.
		expect(isInvalidated(queryClient, mePlaybackKeys.titleStates())).toBe(true);

		// Other titles, id-less list keys and unrelated domains stay untouched.
		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_B))).toBe(false);
		expect(isInvalidated(queryClient, metadataKeys.details(TITLE_B))).toBe(false);
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_B]))).toBe(false);
		expect(isInvalidated(queryClient, metadataKeys.library("library-1", "movie", 24, {}))).toBe(false);
		expect(isInvalidated(queryClient, viewerKeys.navigation())).toBe(false);
	});

	it("covers several titles (merge sources plus target) in one pass", async () => {
		const queryClient = seededClient();

		await invalidateMetadataEntities(queryClient, [TITLE_A, TITLE_B]);

		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_A))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.byId(TITLE_B))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_A]))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.cards([TITLE_B]))).toBe(true);
		expect(isInvalidated(queryClient, metadataKeys.library("library-1", "movie", 24, {}))).toBe(false);
	});
});
