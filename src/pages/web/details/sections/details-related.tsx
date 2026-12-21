import { useMetadataRelated } from "@/client/hooks/use-metadata-queries";
import { useInView } from "@/hooks/use-in-view";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { DetailsRail } from "../components/details-rail";

export function DetailsRelated({ metadataId }: { metadataId: string }) {
	const { ref, inView } = useInView({ triggerOnce: true, rootMargin: "600px 0px" });
	const { data: results, isLoading, isError, refetch } = useMetadataRelated(metadataId, { enabled: inView });

	return (
		<div ref={ref} className="min-h-12.5">
			<DetailsRail
				title={m.web_more_like_this()}
				items={results?.data ?? []}
				isLoading={inView && isLoading}
				isError={isError}
				hasData={results !== undefined}
				onRetry={() => detach(refetch())}
				errorMessage={m.web_similar_fetch_failed()}
				loadingLabel={m.web_loading_similar()}
			/>
		</div>
	);
}
