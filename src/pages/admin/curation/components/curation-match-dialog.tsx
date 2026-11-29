import { Combine } from "lucide-react";
import { useState } from "react";
import type { CurationFinding } from "@/client/admin-curation-api";
import { buildMatchBody, selectedPaths } from "@/client/curation-payloads";
import { useCurationMatch } from "@/client/hooks/use-admin-curation";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { CurationResultList } from "./curation-result-list";

interface CurationMatchDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	selected: readonly CurationFinding[];
	onApplied: () => void;
}

/** Bulk match previews every path first; the write only runs after the admin confirms. */
export function CurationMatchDialog({ open, onOpenChange, selected, onApplied }: CurationMatchDialogProps) {
	const [metadataId, setMetadataId] = useState("");
	const { previewMutation, applyMutation } = useCurationMatch();
	const paths = selectedPaths(selected);
	const libraryId = selected[0]?.libraryId ?? "";
	const preview = previewMutation.data;
	const canPreview = paths.length > 0 && metadataId.trim() !== "";

	const apply = async () => {
		await applyMutation.mutateAsync(buildMatchBody(libraryId, metadataId.trim(), paths, false));
		onApplied();
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] w-full overflow-y-auto sm:max-w-2xl">
				<DialogHeader className="gap-1.5">
					<DialogTitle>
						<span className="flex items-center gap-2">
							<Combine className="text-primary size-5" aria-hidden="true" />
							{m.admin_curation_match_title()}
						</span>
					</DialogTitle>
					<DialogDescription>{m.admin_curation_match_description({ count: paths.length })}</DialogDescription>
				</DialogHeader>

				<Field className="gap-2">
					<FieldLabel>{m.admin_curation_match_metadata_id()}</FieldLabel>
					<Input
						value={metadataId}
						onChange={(event) => setMetadataId(event.target.value)}
						placeholder={m.admin_curation_match_metadata_placeholder()}
						aria-label={m.admin_curation_match_metadata_id()}
					/>
					<p className="text-muted-foreground text-xs">{m.admin_curation_match_metadata_hint()}</p>
				</Field>

				<AsyncButton
					type="button"
					variant="outline"
					disabled={!canPreview}
					isPending={previewMutation.isPending}
					pendingLabel={m.admin_curation_previewing()}
					onClick={() => previewMutation.mutate(buildMatchBody(libraryId, metadataId.trim(), paths, true))}
				>
					{m.admin_curation_preview()}
				</AsyncButton>

				{preview && (
					<div className="border-border/80 flex flex-col gap-3 rounded-xl border p-4">
						<p className="text-sm font-medium">{m.admin_curation_preview_result({ count: preview.results.length })}</p>
						<CurationResultList results={preview.results} />
						<p className="text-muted-foreground text-xs">{m.admin_curation_audit_note()}</p>
						<ConfirmAction
							trigger={
								<Button type="button" disabled={applyMutation.isPending}>
									{m.admin_curation_apply()}
								</Button>
							}
							title={m.admin_curation_match_confirm_title({ count: paths.length })}
							description={m.admin_curation_match_confirm_description({ id: metadataId.trim() })}
							confirmLabel={m.admin_curation_apply()}
							onConfirm={() => detach(apply())}
						/>
					</div>
				)}

				<DialogFooter className="border-t">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{m.common_close()}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
