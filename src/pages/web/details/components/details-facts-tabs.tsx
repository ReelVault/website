import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import type { detailsMetadataFields } from "@/client/utils/fields";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { m } from "@/paraglide/messages";
import { DetailsInfo, DetailsRatings, DetailsSummary } from "../sections/details-info";

/** Overview, details and ratings tabs under the hero. Only the active tab's content is mounted. */
export function DetailsFactsTabs({ metadata }: { metadata: RequireFields<MetadataWithRelation, typeof detailsMetadataFields> }) {
	return (
		<Tabs defaultValue="overview" className="flex flex-col gap-8">
			<TabsList variant="line" aria-label={m.common_details()}>
				<TabsTrigger value="overview" className="after:bg-primary">
					{m.web_details_tab_overview()}
				</TabsTrigger>
				<TabsTrigger value="details" className="after:bg-primary">
					{m.common_details()}
				</TabsTrigger>
				<TabsTrigger value="ratings" className="after:bg-primary">
					{m.web_details_tab_ratings()}
				</TabsTrigger>
			</TabsList>
			<TabsContent value="overview">
				<DetailsSummary metadata={metadata} />
			</TabsContent>
			<TabsContent value="details">
				<DetailsInfo metadata={metadata} />
			</TabsContent>
			<TabsContent value="ratings">
				<DetailsRatings metadata={metadata} />
			</TabsContent>
		</Tabs>
	);
}
