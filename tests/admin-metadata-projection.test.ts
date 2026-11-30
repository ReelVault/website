import { describe, expect, mock, test } from "bun:test";

const getAllCalls: unknown[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		metadata: {
			getAll: (query: unknown) => {
				getAllCalls.push(query);

				return Promise.resolve({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 });
			},
		},
	},
}));

const { adminMetadataQueryOptions } = await import("../src/client/hooks/use-admin-metadata");

describe("admin catalog projection", () => {
	test("asks only for the columns and badges the grid renders", async () => {
		const options = adminMetadataQueryOptions({ page: 1, pageSize: 20, search: "", sort: "recent" });
		await options.queryFn();

		expect(getAllCalls).toHaveLength(1);
		expect(getAllCalls[0]).toMatchObject({
			fields: "id,type,title,releaseDate,rating,matchScore,hasMissingTranslation,images.imageType,images.data.id,images.data.updatedAt",
			page: 1,
			limit: 20,
			sortBy: "createdAt",
			sortOrder: "desc",
		});
	});
});
