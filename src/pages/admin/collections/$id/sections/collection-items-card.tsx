import type { CollectionSortMode } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { AdminFormSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { COLLECTION_SORT_OPTIONS } from "../../components/collection-sort-options";
import { CollectionOrderItemRow, type OrderItem } from "../components/collection-order-item-row";

interface CollectionItemsCardProps {
	orderItems: OrderItem[];
	sortMode: CollectionSortMode;
	orderDirty: boolean;
	isLoading: boolean;
	isError: boolean;
	/** Whether a previous successful read is cached; a failed refetch then keeps the rows. */
	hasData: boolean;
	isSubmitting: boolean;
	onRetry: () => void;
	onMoveItem: (index: number, direction: -1 | 1) => void;
}

export function CollectionItemsCard({
	orderItems,
	sortMode,
	orderDirty,
	isLoading,
	isError,
	hasData,
	isSubmitting,
	onRetry,
	onMoveItem,
}: CollectionItemsCardProps) {
	const currentSortLabel = COLLECTION_SORT_OPTIONS.find((option) => option.value === sortMode)?.label ?? sortMode;

	let itemsContent: ReactNode;
	if (isError && !hasData) {
		itemsContent = <AppErrorState title={m.admin_collections_fetch_failed_retry()} onRetry={onRetry} />;
	} else if (isLoading) {
		itemsContent = <AppLoadingState />;
	} else if (orderItems.length === 0) {
		itemsContent = <AppEmptyState title={m.admin_collections_no_titles_yet()} />;
	} else {
		itemsContent = (
			<ScrollArea className="h-96">
				<ul className="flex flex-col gap-2 pr-2">
					{orderItems.map((item, index) => (
						<CollectionOrderItemRow
							key={item.id}
							item={item}
							index={index}
							totalCount={orderItems.length}
							sortMode={sortMode}
							isSubmitting={isSubmitting}
							onMoveItem={onMoveItem}
						/>
					))}
				</ul>
			</ScrollArea>
		);
	}

	return (
		<AdminFormSection
			title={
				sortMode === "manual"
					? m.admin_collections_manual_order_count({ count: orderItems.length })
					: m.admin_collections_titles_in_collection_count({ count: orderItems.length })
			}
			description={
				sortMode === "manual" ? m.admin_collections_order_help() : m.admin_collections_sorted_by_label({ sort: currentSortLabel })
			}
			badge={isLoading ? <Spinner size="default" /> : undefined}
		>
			{itemsContent}
			{sortMode === "manual" && orderDirty && <p className="text-primary mt-3 text-xs">{m.admin_collections_order_changed_save()}</p>}
		</AdminFormSection>
	);
}
