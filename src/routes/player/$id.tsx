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
	beforeLoad: async ({ context, params, location }) => {
		await ensureAuthenticated(context, "permissions", location.href, { requireProfile: true });
		// Playback start is the most latency-sensitive navigation in the app —
		// kick off the gating fetches while the chunk is still downloading.
		if (!params.id) return;

		detach(async () => {
			const { playbackViewQueryOptions } = await import("@/client/hooks/use-playback-session");

			await context.queryClient.query(playbackViewQueryOptions(params.id));
		});
	},
	component: PlayerLayout,
	validateSearch: playerSearchValidator,
});
