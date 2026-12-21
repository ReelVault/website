import { Film } from "lucide-react";

import { AppEmptyState } from "@/components/app-states";
import { m } from "@/paraglide/messages";

export function DiscoveryEmpty() {
	return (
		<AppEmptyState
			className="cinema-surface mt-10 max-w-xl p-8"
			icon={Film}
			title={m.web_catalog_still_empty()}
			description={m.web_add_media_hint()}
		/>
	);
}
