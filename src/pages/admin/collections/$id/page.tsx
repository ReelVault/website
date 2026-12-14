import type { CollectionSortMode, MetadataSorting } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { Save } from "lucide-react";
import type { ChangeEvent, MouseEvent } from "react";
import { useState } from "react";
import { reelvault } from "@/client/client";
import { useAdminCollection, useAdminCollections } from "@/client/hooks/use-admin-collections";
import { collectionOrderItemFields } from "@/client/utils/fields";
import { fetchAllPages } from "@/client/utils/query-helpers";
import { metadataKeys } from "@/client/utils/query-keys";
import { AsyncButton } from "@/components/async-button";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminStickyActions, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { COLLECTION_SORT_OPTIONS, getCollectionSortConfig } from "../components/collection-sort-options";
import { CollectionEditorSkeleton } from "./components/collection-editor-skeleton";
import type { OrderItem } from "./components/collection-order-item-row";
import { CollectionEditorHeader } from "./sections/collection-editor-header";
import { CollectionItemsCard } from "./sections/collection-items-card";
import { CollectionNameCard } from "./sections/collection-name-card";
import { CollectionProvidersCard } from "./sections/collection-providers-card";
import { CollectionSortCard } from "./sections/collection-sort-card";

/** Every item of the collection: the editor saves this list back as the manual order, so a truncated first page must never present itself as the whole collection. */
export function fetchCollectionOrderItems(collectionId: string, sortBy: NonNullable<MetadataSorting["sortBy"]>, sortOrder: "asc" | "desc") {
	return fetchAllPages((page) =>
		reelvault.metadata.list({
			collectionIds: collectionId,
			fields: collectionOrderItemFields,
			include: ["images"],
			sortBy,
			sortOrder,
			hasMediaFiles: true,
			limit: 100,
			page,
		}),
	);
}

export default function AdminCollectionEditorPage() {
	const { id: collectionId } = useParams({ from: "/admin/collections/$id" });
	const { updateCollection, updateCollectionOrder, isUpdating, isUpdatingOrder } = useAdminCollections();
	const collectionQuery = useAdminCollection(collectionId);

	const [name, setName] = useState("");
	const [sortMode, setSortMode] = useState<CollectionSortMode>("release_date");
	const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
	const [orderDirty, setOrderDirty] = useState(false);

	const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
		setName(event.target.value);
	};

	const handleSortModeChange = (mode: CollectionSortMode) => {
		setSortMode(mode);
	};

	const handleSortOptionClick = (event: MouseEvent<HTMLButtonElement>) => {
		const mode = event.currentTarget.dataset.sortMode;
		if (!mode) return;

		const matched = COLLECTION_SORT_OPTIONS.find((option) => option.value === mode);
		if (matched) handleSortModeChange(matched.value);
	};

	const moveItem = (index: number, direction: -1 | 1) => {
		setOrderItems((current) => {
			const target = index + direction;
			if (target < 0 || target >= current.length) return current;

			const next = [...current];
			const [moved] = next.splice(index, 1);
			if (!moved) return current;

			next.splice(target, 0, moved);

			return next;
		});
		setOrderDirty(true);
	};

	const sortConfig = getCollectionSortConfig(sortMode);

	const itemsQuery = useQuery({
		queryKey: metadataKeys.collectionOrder(collectionId, sortConfig.sortBy, sortConfig.sortOrder),
		queryFn: () => fetchCollectionOrderItems(collectionId, sortConfig.sortBy, sortConfig.sortOrder),
		// Gate on the collection detail: sortMode only syncs from it after it
		// loads, so firing earlier fetches the items under the wrong sort and
		// then again under the real one.
		enabled: Boolean(collectionId) && collectionQuery.data !== undefined,
		staleTime: 1000 * 60 * 5,
	});

	const [syncedCollection, setSyncedCollection] = useState<typeof collectionQuery.data>();
	if (collectionQuery.data !== syncedCollection) {
		setSyncedCollection(collectionQuery.data);
		if (collectionQuery.data) {
			setName(collectionQuery.data.name);
			setSortMode(collectionQuery.data.sortMode);
		}

		setOrderDirty(false);
	}

	const [syncedItems, setSyncedItems] = useState<typeof itemsQuery.data>();
	if (itemsQuery.data !== syncedItems) {
		setSyncedItems(itemsQuery.data);
		if (itemsQuery.data) {
			setOrderItems(
				itemsQuery.data.data.map((item) => ({
					id: item.id,
					title: item.title,
					type: item.type,
					releaseDate: item.releaseDate,
					images: (item.images ?? []).map((image) => ({
						imageType: image.imageType,
						data: image.data ? { id: image.data.id, updatedAt: image.data.updatedAt } : null,
					})),
				})),
			);
			setOrderDirty(false);
		}
	}

	const collection = collectionQuery.data;
	if (!collectionId) {
		return <EditorMessage message={m.admin_collections_no_identifier_back_to_list()} />;
	}

	if (collectionQuery.isLoading) {
		return <CollectionEditorSkeleton />;
	}

	if (!collection) {
		return <EditorMessage message={m.admin_collections_failed_to_fetch()} onRetry={() => detach(collectionQuery.refetch())} />;
	}

	const hasNameChange = name.trim() !== collection.name;
	const hasSortModeChange = sortMode !== collection.sortMode;
	const isSubmitting = isUpdating || isUpdatingOrder;

	const handleSave = async () => {
		const normalizedName = name.trim();
		if (!normalizedName) return;

		const updatePayload: { name?: string; sortMode?: CollectionSortMode } = {};
		if (hasNameChange) updatePayload.name = normalizedName;

		if (hasSortModeChange) updatePayload.sortMode = sortMode;

		await Promise.all([
			Object.keys(updatePayload).length > 0 ? updateCollection({ id: collectionId, data: updatePayload }) : Promise.resolve(),
			sortMode === "manual" && orderItems.length > 0
				? updateCollectionOrder({
						id: collectionId,
						metadataIds: orderItems.map((item) => item.id),
					})
				: Promise.resolve(),
		]);
	};

	const saveDisabled = isSubmitting || !name.trim() || (sortMode === "manual" && (itemsQuery.isLoading || orderItems.length === 0));

	const handleSaveClick = () => detach(handleSave());

	return (
		<div className="flex flex-col gap-6">
			{collectionQuery.isError && (
				<EditorMessage message={m.admin_collections_failed_to_fetch()} onRetry={() => detach(collectionQuery.refetch())} />
			)}
			<CollectionEditorHeader />

			<CollectionNameCard name={name} onNameChange={handleNameChange} />

			{/* API gap: GET /collections/:id no longer returns providers (the server prunes them from the
			    detail response). The card keeps its empty state until the API exposes them again. */}
			<CollectionProvidersCard providers={undefined} />

			<CollectionSortCard sortMode={sortMode} onSortOptionClick={handleSortOptionClick} />

			<CollectionItemsCard
				orderItems={orderItems}
				sortMode={sortMode}
				orderDirty={orderDirty}
				isLoading={itemsQuery.isLoading}
				isError={itemsQuery.isError}
				hasData={itemsQuery.data !== undefined}
				isSubmitting={isSubmitting}
				onRetry={() => detach(itemsQuery.refetch())}
				onMoveItem={moveItem}
			/>

			<AdminStickyActions>
				<AdminBackLink to="/admin/collections" label={m.common_cancel()} />
				<AsyncButton isPending={isSubmitting} pendingLabel={m.common_saving_dots()} disabled={saveDisabled} onClick={handleSaveClick}>
					<Save className="size-4" aria-hidden="true" />
					{m.common_save_changes()}
				</AsyncButton>
			</AdminStickyActions>
		</div>
	);
}
