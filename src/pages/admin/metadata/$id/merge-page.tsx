import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Combine, Search } from "lucide-react";
import { useState } from "react";
import { reelvault } from "@/client/client";
import { useAdminMergeSplit } from "@/client/hooks/use-admin-merge-split";
import { useAdminMetadataEditor } from "@/client/hooks/use-admin-metadata-editor";
import { metadataKeys } from "@/client/utils/query-keys";
import { AppEmptyState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import {
	AdminEditorLoadingFrame,
	AdminEditorPage,
	AdminFormSection,
	AdminInfoPanel,
	AdminSearch,
	AdminSection,
	AdminStickyActions,
	EditorMessage,
} from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { MergeMetadataCandidateItem } from "./_components/merge-metadata-candidate-item";
import { MergeConflictList, MergeCountsGrid } from "./_components/merge-split-preview";

/** Full-page merge editor: search and select duplicates, preview the server plan, then confirm the write. */
export default function MetadataMergePage() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id_/merge" });
	const navigate = useNavigate();
	const { metadataQuery } = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));
	const backToTitle = () => detach(() => navigate({ to: "/admin/metadata/$id", params: { id: metadataId } }));

	if (metadataQuery.isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/metadata/$id"
				backParams={{ id: metadataId }}
				backLabel={m.common_back()}
				title={m.admin_metadata_merge_page_title()}
				label={m.admin_metadata_link_metadata()}
			/>
		);
	}
	if (!metadataQuery.data) {
		return <EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(metadataQuery.refetch())} />;
	}

	return (
		<div className="flex flex-col gap-6">
			{metadataQuery.isError && (
				<EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(metadataQuery.refetch())} />
			)}
			<MetadataMergeEditor key={metadataId} metadataId={metadataId} type={metadataQuery.data.type} onDone={backToTitle} />
		</div>
	);
}

function MetadataMergeEditor({ metadataId, type, onDone }: { metadataId: string; type: "movie" | "tv_show"; onDone: () => void }) {
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
	const [previewedSourceIds, setPreviewedSourceIds] = useState<string[] | null>(null);
	const debouncedSearch = useDebounce({ value: searchQuery, delay: 350 });
	const { mergePreviewMutation, mergeMutation } = useAdminMergeSplit(metadataId);

	const candidatesQuery = useQuery({
		queryKey: metadataKeys.mergeCandidates(type, debouncedSearch),
		placeholderData: keepPreviousData,
		queryFn: async () => {
			const res = await reelvault.metadata.getAll({
				title: debouncedSearch.trim() || undefined,
				type,
				// The candidate row draws the poster of each match.
				include: ["images"],
				limit: 20,
			});

			return res.data;
		},
		staleTime: 120_000,
	});

	const candidates = candidatesQuery.data?.filter((item) => item.id !== metadataId) ?? [];
	const preview = mergePreviewMutation.data;
	const canPreview = selectedSourceIds.length > 0;
	const selectedSourceIdSet = new Set(selectedSourceIds);
	// The preview belongs to the selection it was taken for; a changed selection
	// hides it (and its confirmation) until the user previews again.
	const previewMatchesSelection =
		previewedSourceIds !== null &&
		previewedSourceIds.length === selectedSourceIds.length &&
		previewedSourceIds.every((id) => selectedSourceIdSet.has(id));

	const toggleSource = (id: string) => {
		setSelectedSourceIds((current) => (current.includes(id) ? current.filter((candidate) => candidate !== id) : [...current, id]));
	};

	const apply = async () => {
		if (!previewedSourceIds) return;

		await mergeMutation.mutateAsync({ sourceIds: previewedSourceIds });
		onDone();
	};

	return (
		<AdminEditorPage
			backTo="/admin/metadata/$id"
			backParams={{ id: metadataId }}
			backLabel={m.common_back()}
			title={m.admin_metadata_merge_page_title()}
		>
			<AdminFormSection title={m.admin_metadata_search_second_title()} description={m.admin_metadata_merge_source_hint()} icon={Search}>
				<AdminSearch value={searchQuery} onChange={setSearchQuery} placeholder={m.admin_metadata_search_second_title()} />

				<div className="flex flex-col gap-2">
					{candidatesQuery.isLoading && <SkeletonList count={3} itemClassName="h-16 w-full rounded-xl" />}

					{candidatesQuery.isError && candidatesQuery.data === undefined && (
						<div className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-4 text-center text-sm">
							{m.admin_metadata_search_error()}{" "}
							<button
								type="button"
								onClick={() => detach(() => candidatesQuery.refetch())}
								className="hover:text-destructive/80 font-medium underline underline-offset-2"
							>
								{m.common_try_again()}
							</button>
						</div>
					)}

					{!(candidatesQuery.isLoading || (candidatesQuery.isError && candidatesQuery.data === undefined)) && candidates.length === 0 && (
						<AppEmptyState
							title={searchQuery ? m.admin_metadata_no_same_type_matches() : m.admin_metadata_find_duplicate_hint()}
							className="min-h-0"
						/>
					)}

					{candidates.map((candidate) => (
						<MergeMetadataCandidateItem
							key={candidate.id}
							candidate={candidate}
							isSelected={selectedSourceIdSet.has(candidate.id)}
							onSelect={toggleSource}
						/>
					))}
				</div>
			</AdminFormSection>

			<AdminInfoPanel title={m.admin_metadata_merge_warning_title()} description={m.admin_metadata_merge_warning()} defaultOpen>
				<p className="text-muted-foreground text-xs">{m.admin_metadata_merge_audit_note()}</p>
			</AdminInfoPanel>

			{preview && previewMatchesSelection && (
				<AdminSection title={m.admin_metadata_merge_preview_result({ count: preview.sourceIds.length })} description={preview.summary}>
					<div className="flex flex-col gap-3">
						<MergeCountsGrid counts={preview.counts} />
						<MergeConflictList conflicts={preview.conflicts} />
						<ConfirmAction
							trigger={
								<Button type="button" disabled={mergeMutation.isPending}>
									<Combine className="size-4" aria-hidden="true" />
									{m.admin_metadata_merge_confirm()}
								</Button>
							}
							title={m.admin_metadata_merge_confirm_title({ count: preview.sourceIds.length })}
							description={m.admin_metadata_merge_confirm_description({ title: preview.targetTitle })}
							confirmLabel={m.admin_metadata_merge_confirm()}
							onConfirm={() => detach(apply())}
						/>
					</div>
				</AdminSection>
			)}

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onDone}>
					{m.common_cancel()}
				</Button>
				<AsyncButton
					type="button"
					disabled={!canPreview}
					isPending={mergePreviewMutation.isPending}
					pendingLabel={m.admin_metadata_previewing()}
					onClick={() => {
						setPreviewedSourceIds([...selectedSourceIds]);
						mergePreviewMutation.mutate({ sourceIds: selectedSourceIds });
					}}
				>
					<Search className="size-4" aria-hidden="true" />
					{m.admin_metadata_preview()}
				</AsyncButton>
			</AdminStickyActions>
		</AdminEditorPage>
	);
}
