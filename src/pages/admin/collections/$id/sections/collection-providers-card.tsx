import { Badge } from "@/components/ui/badge";
import { AdminFormSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { type CollectionProvider, CollectionProviderItem } from "../components/collection-provider-item";

interface CollectionProvidersCardProps {
	providers?: CollectionProvider[] | null;
}

export function CollectionProvidersCard({ providers }: CollectionProvidersCardProps) {
	return (
		<AdminFormSection
			title={m.admin_collections_external_providers()}
			description={m.admin_collections_external_identifiers()}
			badge={
				providers && providers.length > 0 ? (
					<Badge variant="secondary" size="sm">
						{m.common_providers_count({ count: providers.length })}
					</Badge>
				) : undefined
			}
		>
			{providers && providers.length > 0 ? (
				<div className="grid gap-3 sm:grid-cols-2">
					{providers.map((provider) => (
						<CollectionProviderItem key={provider.id || `${provider.name}-${provider.externalId}`} provider={provider} />
					))}
				</div>
			) : (
				<div className="border-border/70 bg-muted/20 text-muted-foreground rounded-xl border border-dashed p-4 text-center text-xs">
					{m.admin_collections_no_providers_desc()}
				</div>
			)}
		</AdminFormSection>
	);
}
