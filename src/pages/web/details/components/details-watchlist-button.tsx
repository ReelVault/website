import { useDetailsMetadata } from "@/client/hooks/use-metadata-queries";
import { WatchlistButton } from "@/components/watchlist-button";

export function DetailsWatchlistButton({ metadataId }: { metadataId: string }) {
	// The watchlist flag rides the hero row's included `state` — no separate query.
	const { data } = useDetailsMetadata(metadataId);
	const isOnWatchlist = data?.state?.inDefaultList ?? false;

	return <WatchlistButton metadataId={metadataId} isOnWatchlist={isOnWatchlist} />;
}
