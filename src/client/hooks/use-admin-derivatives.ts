import type { TrickplayOrphanDeleteRequest, TrickplayStorageMigrationRequest } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

export function useDerivativesSummary() {
	const query = useQuery({
		queryKey: adminKeys.derivativesSummary(),
		queryFn: () => reelvault.admin.sidecars.getDerivativesSummary(),
		staleTime: 15_000,
	});

	return { summary: query.data, isLoading: query.isLoading, isFetching: query.isFetching, error: query.error, refetch: query.refetch };
}

export function useMigrateTrickplayStorage() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (body: TrickplayStorageMigrationRequest) => reelvault.admin.sidecars.bulkMigrateTrickplayStorage(body),
		onSuccess: async (result) => {
			const count = result.results.filter((item) => item.status === (result.dryRun ? "wouldApply" : "ok")).length;
			if (result.dryRun) toast.success(m.hooks_derivatives_migration_done({ count }));
			else toast.success(m.hooks_derivatives_migration_applied({ count }));
			await queryClient.invalidateQueries({ queryKey: adminKeys.derivativesSummary() });
		},
		onError: (error) => toastError(m.hooks_derivatives_migration_error(), error),
	});
}

export function useCleanupOrphanTrickplay() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (body: TrickplayOrphanDeleteRequest) => reelvault.admin.sidecars.bulkDeleteOrphanTrickplayStorage(body),
		onSuccess: async (result) => {
			if (result.dryRun) toast.success(m.hooks_derivatives_orphans_done({ count: result.paths.length }));
			else toast.success(m.hooks_derivatives_orphans_applied({ count: result.deleted }));
			await queryClient.invalidateQueries({ queryKey: adminKeys.derivativesSummary() });
		},
		onError: (error) => toastError(m.hooks_derivatives_orphans_error(), error),
	});
}
