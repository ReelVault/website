import type { CurationBlockBody, CurationImportBody, CurationMatchBody } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import type { CurationPageSearch } from "@/types/search-params";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { toCurationQuery } from "../curation-payloads";
import { adminKeys, mediaKeys, metadataKeys } from "../utils/query-keys";

export const adminCurationQueryOptions = (filters: CurationPageSearch) => ({
	queryKey: adminKeys.curationFindings(filters),
	queryFn: () => reelvault.admin.getCurationFindings(toCurationQuery(filters)),
	staleTime: 30_000,
});

export function useCurationFindings(filters: CurationPageSearch) {
	return useQuery(adminCurationQueryOptions(filters));
}

/** Preview is read-only; applied mutations invalidate the paged findings and the catalog views they change. */
export function useCurationMatch() {
	const queryClient = useQueryClient();

	const previewMutation = useMutation({
		mutationFn: (body: CurationMatchBody) => reelvault.admin.matchCurationFindings(body),
		onError: (error) => toastError(m.toast_admin_curation_preview_failed(), error),
	});

	const applyMutation = useMutation({
		mutationFn: (body: CurationMatchBody) => reelvault.admin.matchCurationFindings({ ...body, dryRun: false }),
		onSuccess: async () => {
			toast.success(m.toast_admin_curation_match_done());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() }),
				queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
		},
		onError: (error) => toastError(m.toast_admin_curation_match_failed(), error),
	});

	return { previewMutation, applyMutation };
}

export function useCurationBlock() {
	const queryClient = useQueryClient();

	const blockMutation = useMutation({
		mutationFn: (body: CurationBlockBody) => reelvault.admin.blockCurationPaths({ ...body, dryRun: false }),
		onSuccess: async () => {
			toast.success(m.toast_admin_curation_block_done());
			await queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() });
		},
		onError: (error) => toastError(m.toast_admin_curation_block_failed(), error),
	});

	return { blockMutation };
}

export function useCurationImport() {
	const queryClient = useQueryClient();

	const importMutation = useMutation({
		mutationFn: (body: CurationImportBody) => reelvault.admin.importCurationFinding(body),
		onSuccess: async () => {
			toast.success(m.toast_admin_curation_import_done());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.curationFindingsAll() }),
				queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
		},
		onError: (error) => toastError(m.toast_admin_curation_import_failed(), error),
	});

	return { importMutation };
}
