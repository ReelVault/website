import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { WatchlistButton } from "@/components/watchlist-button";

export function DetailsWatchlistButton({ metadataId }: { metadataId: string }) {
	// User state comes from the details-view composite — no separate query.
	const { data } = useDetailsView(metadataId);
	const isOnWatchlist = data?.userState.inWatchlist ?? false;

	return <WatchlistButton metadataId={metadataId} isOnWatchlist={isOnWatchlist} />;
}
