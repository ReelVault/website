import { createFileRoute } from "@tanstack/react-router";
import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { coerceSearchBoolean } from "@/types/search-params";
import { ensureAuthenticated } from "../-auth-guard";

const PlayerLayout = lazyRouteComponent(async () => {
	const mod = await import("@/pages/player/player-layout");

	return { default: mod.PlayerLayout };
});

// zod-free validateSearch — see src/types/search-params.ts for the rationale.
// Booleans arrive as plain URL strings, so coerce the canonical spellings.
interface PlayerSearch {
	collection?: boolean;
	collectionId?: string;
	/** Server-provided resume point of the episode row the viewer selected. */
	resume?: number;
}

function playerSearchValidator(search: Record<string, unknown>): PlayerSearch {
	const rawResume = typeof search.resume === "number" ? search.resume : Number(search.resume);
	const resume = Number.isFinite(rawResume) && rawResume > 0 ? rawResume : undefined;

	return {
		collection: coerceSearchBoolean(search.collection),
		collectionId: typeof search.collectionId === "string" ? search.collectionId : undefined,
		resume,
	};
}

export const Route = createFileRoute("/player/$id")({
	beforeLoad: async ({ context, params, location, search }) => {
		await ensureAuthenticated(context, "permissions", location.href, { requireProfile: true });
		// Playback start is the most latency-sensitive navigation in the app —
		// kick off the gating fetches while the chunk is still downloading.
		if (!params.id) return;

		const hasUrlResume = typeof search.resume === "number" && Number.isFinite(search.resume) && search.resume > 0;
		detach(async () => {
			const { playerMediaFileQueryOptions, playerMetadataQueryOptions, playerProgressQueryOptions } = await import(
				"@/client/hooks/use-player-queries"
			);
			const mediaFile = await context.queryClient.query(playerMediaFileQueryOptions(params.id));

			// Only the start-blocking wave is warmed here; background sections
			// (markers, chapters, subtitles, episode context, preferences) wait
			// until the player session exists. An explicit URL resume replaces
			// the saved progress, so that read is warmed only when needed.
			const reads: Array<Promise<unknown>> = [context.queryClient.query(playerMetadataQueryOptions(mediaFile.metadataId))];
			if (!hasUrlResume) reads.push(context.queryClient.query(playerProgressQueryOptions(mediaFile.metadataId)));
			await Promise.all(reads);
		});
	},
	component: PlayerLayout,
	validateSearch: playerSearchValidator,
});
