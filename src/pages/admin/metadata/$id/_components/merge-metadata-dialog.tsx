import type { MetadataWithRelation } from "@reelvault/sdk";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Combine, Search } from "lucide-react";
import { useState } from "react";
import { reelvault } from "@/client/client";
import { useAdminMergeSplit } from "@/client/hooks/use-admin-merge-split";
import { metadataKeys } from "@/client/utils/query-keys";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SkeletonList } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { MergeMetadataCandidateItem } from "./merge-metadata-candidate-item";
import { MergeConflictList, MergeCountsGrid } from "./merge-split-preview";

/** Up to 20 duplicates are matched to this title; the server previews every move before the write. */
export function MergeMetadataDialog({
	metadata,
	open,
	onOpenChange,
}: {
	metadata: MetadataWithRelation;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
	const debouncedSearch = useDebounce({ value: searchQuery, delay: 350 });
	const { mergePreviewMutation, mergeMutation } = useAdminMergeSplit(metadata.id);

	const candidatesQuery = useQuery({
		queryKey: metadataKeys.mergeCandidates(metadata.type, debouncedSearch),
		placeholderData: keepPreviousData,
		enabled: open,
		queryFn: async () => {
			const res = await reelvault.metadata.getAll({
				title: debouncedSearch.trim() || undefined,
				type: metadata.type,
				limit: 20,
			});

			// Keep the shared cache id-independent: filtering the current title in
			// queryFn made a cache entry created for A omit A from B's candidates
			// and offer B itself. Filter at the consumer instead.
			return res.data;
		},
		staleTime: 120_000,
	});

	const candidates = candidatesQuery.data?.filter((item) => item.id !== metadata.id) ?? [];
	const preview = mergePreviewMutation.data;
	const canPreview = selectedSourceIds.length > 0;

	const toggleSource = (id: string) => {
		setSelectedSourceIds((current) => (current.includes(id) ? current.filter((candidate) => candidate !== id) : [...current, id]));
	};

	const apply = async () => {
		await mergeMutation.mutateAsync({ sourceIds: selectedSourceIds });
		onOpenChange(false);
		setSelectedSourceIds([]);
		setSearchQuery("");
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] w-full overflow-y-auto sm:max-w-2xl">
				<DialogHeader className="gap-1.5 border-b">
					<DialogTitle>{m.admin_metadata_link_metadata()}</DialogTitle>
					<DialogDescription>
						{m.admin_metadata_merge_desc_1()} <strong>{m.admin_metadata_merge_quoted_title({ title: metadata.title })}</strong>
						{m.admin_metadata_merge_desc_2()}
					</DialogDescription>
				</DialogHeader>

				<div className="relative">
					<Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden="true" />
					<Input
						leadingIcon
						value={searchQuery}
						onChange={(event) => setSearchQuery(event.target.value)}
						placeholder={m.admin_metadata_search_second_title()}
						aria-label={m.admin_metadata_search_second_title()}
					/>
				</div>

				<p className="text-muted-foreground text-xs">
					{`${m.admin_metadata_merge_selected_count({ count: selectedSourceIds.length })} · ${m.admin_metadata_merge_source_hint()}`}
				</p>

				<div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
					{candidatesQuery.isLoading && <SkeletonList count={3} itemClassName="h-16 w-full rounded-xl" />}

					{candidatesQuery.isError && (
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

					{!(candidatesQuery.isLoading || candidatesQuery.isError) && candidates.length === 0 && (
						<div className="border-border text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
							{searchQuery ? m.admin_metadata_no_same_type_matches() : m.admin_metadata_find_duplicate_hint()}
						</div>
					)}

					{candidates.map((candidate) => (
						<MergeMetadataCandidateItem
							key={candidate.id}
							candidate={candidate}
							isSelected={selectedSourceIds.includes(candidate.id)}
							onSelect={toggleSource}
						/>
					))}
				</div>

				<div className="border-warning/30 bg-warning/10 text-warning flex items-start gap-3 rounded-xl border p-3.5 text-xs leading-relaxed">
					<AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
					<span>
						<strong>{m.admin_metadata_merge_warning_title()}</strong> {m.admin_metadata_merge_warning()}
					</span>
				</div>

				<AsyncButton
					type="button"
					variant="outline"
					disabled={!canPreview}
					isPending={mergePreviewMutation.isPending}
					pendingLabel={m.admin_metadata_previewing()}
					onClick={() => {
						mergePreviewMutation.mutate({ sourceIds: selectedSourceIds });
					}}
				>
					{m.admin_metadata_preview()}
				</AsyncButton>

				{preview && (
					<div className="border-border/80 flex flex-col gap-3 rounded-xl border p-4">
						<p className="text-sm font-medium">{m.admin_metadata_merge_preview_result({ count: preview.sourceIds.length })}</p>
						<p className="text-muted-foreground text-xs">{preview.summary}</p>
						<MergeCountsGrid counts={preview.counts} />
						<MergeConflictList conflicts={preview.conflicts} />
						<p className="text-muted-foreground text-xs">{m.admin_metadata_merge_audit_note()}</p>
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
				)}

				<DialogFooter className="border-t">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{m.common_cancel()}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
