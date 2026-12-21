import type { MetadataListItem } from "@reelvault/sdk";
import { Check, Film, Tv } from "lucide-react";

import { SelectableCard } from "@/components/selectable-card";
import { m } from "@/paraglide/messages";

interface ReassignLocalCardProps {
	/** Only the row fields this card draws; the list endpoint returns the metadata list item. */
	item: Pick<MetadataListItem, "id" | "releaseDate" | "title" | "type">;
	isSelected: boolean;
	onSelect: (metadataId: string) => void;
}

export function ReassignLocalCard({ item, isSelected, onSelect }: ReassignLocalCardProps) {
	const releaseYear = item.releaseDate ? item.releaseDate.slice(0, 4) : null;

	return (
		<SelectableCard selected={isSelected} onSelect={() => onSelect(item.id)} contentClassName="flex items-center gap-3 p-2.5">
			<div className="border-border/60 bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg border text-xs font-bold">
				{item.type === "movie" ? <Film className="size-5" /> : <Tv className="size-5" />}
			</div>
			<div className="flex-1 overflow-hidden">
				<h4 className="text-foreground truncate text-sm font-semibold">{item.title}</h4>
				<div className="text-muted-foreground flex items-center gap-2 font-mono text-xs">
					{releaseYear !== null && <span>{releaseYear}</span>}
					<span>{m.common_dot_separator()}</span>
					<span>{m.components_reassign_short_id({ id: item.id.slice(0, 8) })}</span>
				</div>
			</div>
			{isSelected && <Check className="text-primary size-4 shrink-0" />}
		</SelectableCard>
	);
}
