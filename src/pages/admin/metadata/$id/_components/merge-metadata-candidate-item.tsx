import type { MetadataWithRelation } from "@reelvault/sdk";
import { Check } from "lucide-react";
import { SelectableCard } from "@/components/selectable-card";
import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataPoster } from "@/utils/metadata-utils";

interface MergeMetadataCandidateItemProps {
	candidate: MetadataWithRelation;
	isSelected: boolean;
	onSelect: (id: string) => void;
}

export function MergeMetadataCandidateItem({ candidate, isSelected, onSelect }: MergeMetadataCandidateItemProps) {
	const poster = getMetadataPoster(candidate);
	const year = candidate.releaseDate ? getYearFromDate(candidate.releaseDate) : "—";

	return (
		<SelectableCard
			selected={isSelected}
			onSelect={() => onSelect(candidate.id)}
			contentClassName="flex items-center justify-between gap-3"
		>
			<div className="flex min-w-0 items-center gap-3">
				<div className="border-border/60 bg-muted/40 relative aspect-2/3 w-10 shrink-0 overflow-hidden rounded-md border shadow-2xs">
					<ApiImage fileId={poster?.id} cacheKey={poster?.updatedAt} alt={candidate.title} fill className="object-cover" sizes="40px" />
				</div>
				<div className="min-w-0 flex-1">
					<div className="flex items-center gap-2">
						<span className="text-foreground truncate text-sm font-semibold">{candidate.title}</span>
						<Badge variant="outline">{year}</Badge>
					</div>
					<p className="text-muted-foreground truncate font-mono text-xs">{m.common_id_label({ id: candidate.id })}</p>
					{candidate.originalTitle && candidate.originalTitle !== candidate.title && (
						<p className="text-muted-foreground truncate text-xs italic">{candidate.originalTitle}</p>
					)}
				</div>
			</div>

			<div className="flex shrink-0 items-center">
				{isSelected && (
					<div className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-full">
						<Check className="size-3.5" />
					</div>
				)}
			</div>
		</SelectableCard>
	);
}
