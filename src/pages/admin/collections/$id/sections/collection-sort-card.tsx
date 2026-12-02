import type { CollectionSortMode } from "@reelvault/sdk";
import { cn } from "cn";
import type { MouseEvent } from "react";
import { SelectableCard } from "@/components/selectable-card";
import { AdminFormSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { COLLECTION_SORT_OPTIONS } from "../../components/collection-sort-options";

interface CollectionSortCardProps {
	sortMode: CollectionSortMode;
	onSortOptionClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function CollectionSortCard({ sortMode, onSortOptionClick }: CollectionSortCardProps) {
	return (
		<AdminFormSection title={m.admin_collections_title_sorting()} description={m.admin_collections_order_description()}>
			<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{COLLECTION_SORT_OPTIONS.map((option) => {
					const selected = sortMode === option.value;

					return (
						<SelectableCard
							key={option.value}
							selected={selected}
							onClick={onSortOptionClick}
							buttonProps={{ "data-sort-mode": option.value }}
							contentClassName="flex flex-col gap-1"
						>
							<span className={cn("text-sm font-semibold", selected ? "text-primary" : "text-foreground")}>{option.label}</span>
							<span className="text-muted-foreground text-xs leading-relaxed">{option.description}</span>
						</SelectableCard>
					);
				})}
			</div>
		</AdminFormSection>
	);
}
