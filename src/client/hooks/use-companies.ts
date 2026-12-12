import { infiniteQueryOptions, keepPreviousData, queryOptions, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { companyListFields, metadataCardFields } from "../utils/fields";
import { companyKeys } from "../utils/query-keys";
import { seedMetadataStates } from "./metadata-state";

const COMPANIES_PAGE_SIZE = 100;

/** Companies by name, one cursor page at a time, so a catalog with more than a page of studios is read to the end. */
export const companiesListQueryOptions = () =>
	infiniteQueryOptions({
		queryKey: companyKeys.list(),
		initialPageParam: undefined as string | undefined,
		queryFn: ({ pageParam }) =>
			reelvault.companies.getAll({
				limit: COMPANIES_PAGE_SIZE,
				sortBy: "name",
				fields: companyListFields,
				...(pageParam === undefined ? {} : { cursor: pageParam }),
			}),
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		staleTime: 1000 * 60 * 10,
	});

export function useCompanies() {
	return useInfiniteQuery(companiesListQueryOptions());
}

export const companyDetailsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: companyKeys.detail(id),
		queryFn: () => reelvault.companies.getById(id, { fields: companyListFields }),
		staleTime: 600_000,
	});

export function useCompanyDetails(id: string, page = 1, limit = 24) {
	const companyQuery = useQuery({
		...companyDetailsQueryOptions(id),
		enabled: Boolean(id),
	});
	const metadataQuery = useQuery({
		queryKey: companyKeys.metadata(id, { page, limit }),
		queryFn: async ({ client }) => {
			const response = await reelvault.metadata.getAll({ companyIds: id, fields: metadataCardFields, include: "state", page, limit });
			seedMetadataStates(client, response.data);

			return response;
		},
		staleTime: 600_000,
		enabled: Boolean(id),
		placeholderData: keepPreviousData,
	});
	const metadata = metadataQuery.data?.data ?? [];
	const total = metadataQuery.data?.total ?? 0;
	const totalPages = metadataQuery.data?.totalPages ?? 1;

	return {
		companyQuery,
		metadataQuery,
		titlesQuery: metadataQuery,
		titles: metadata,
		metadata,
		total,
		totalPages,
	};
}
