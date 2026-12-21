import type { MetadataSorting } from "@reelvault/sdk";

import { reelvault } from "@/client/client";
import { collectionOrderItemFields } from "@/client/utils/fields";
import { fetchAllPages } from "@/client/utils/query-helpers";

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
