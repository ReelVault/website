import { Compass } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { m } from "@/paraglide/messages";

export function DiscoveryHero() {
	return (
		<PageHeader
			kicker={
				<>
					<Compass className="size-4" aria-hidden="true" />
					{m.web_discovering_catalog()}
				</>
			}
			title={m.web_find_next_session()}
			description={m.web_recommended_description()}
		/>
	);
}
