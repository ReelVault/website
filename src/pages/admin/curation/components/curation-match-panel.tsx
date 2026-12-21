import type { CurationFinding, CurationMatchBody } from "@reelvault/sdk/client";
import { Combine } from "lucide-react";
import { useState } from "react";

import { buildMatchBody, selectedPaths } from "@/client/curation-payloads";
import { useCurationMatch } from "@/client/hooks/use-admin-curation";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { AdminInfoPanel } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { CurationResultList } from "./curation-result-list";

interface CurationMatchPanelProps {
	selected: readonly CurationFinding[];
	onApplied: () => void;
	onClose: () => void;
}

/** Inline match editor: dry-run every selected path, then confirm the write. */
export function CurationMatchPanel({ selected, onApplied, onClose }: CurationMatchPanelProps) {
	const [metadataId, setMetadataId] = useState("");
	const [previewedBody, setPreviewedBody] = useState<CurationMatchBody | null>(null);
	const { previewMutation, applyMutation } = useCurationMatch();
	const paths = selectedPaths(selected);
	const libraryId = selected[0]?.libraryId ?? "";
	const preview = previewMutation.data;
	const canPreview = paths.length > 0 && metadataId.trim() !== "";
	const pathSet = new Set(paths);
	// The preview belongs to the input it was taken for; editing the id or
	// changing the selection hides it (and its confirmation) until re-preview.
	const previewMatchesInput =
		previewedBody?.libraryId === libraryId &&
		previewedBody.metadataId === metadataId.trim() &&
		previewedBody.filePaths.length === paths.length &&
		previewedBody.filePaths.every((path) => pathSet.has(path));
	const previewedForCurrentInput = previewMatchesInput ? previewedBody : null;

	const apply = async () => {
		if (!previewedBody) return;

		await applyMutation.mutateAsync(buildMatchBody(previewedBody.libraryId, previewedBody.metadataId, previewedBody.filePaths, false));
		onApplied();
		onClose();
	};

	return (
		<AdminInfoPanel
			title={m.admin_curation_match_title()}
			description={m.admin_curation_match_description({ count: paths.length })}
			defaultOpen
		>
			<div className="flex flex-col gap-4">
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

				<div className="flex flex-wrap items-center gap-2">
					<AsyncButton
						type="button"
						variant="outline"
						disabled={!canPreview}
						isPending={previewMutation.isPending}
						pendingLabel={m.admin_curation_previewing()}
						onClick={() => {
							const body = buildMatchBody(libraryId, metadataId.trim(), paths, true);
							setPreviewedBody(body);
							previewMutation.mutate(body);
						}}
					>
						<Combine className="size-4" aria-hidden="true" />
						{m.admin_curation_preview()}
					</AsyncButton>
					<Button type="button" variant="ghost" onClick={onClose}>
						{m.common_close()}
					</Button>
				</div>

				{preview && previewedForCurrentInput && (
					<Card padding="compact" className="gap-3">
						<p className="text-sm font-medium">{m.admin_curation_preview_result({ count: preview.results.length })}</p>
						<CurationResultList results={preview.results} />
						<p className="text-muted-foreground text-xs">{m.admin_curation_audit_note()}</p>
						<ConfirmAction
							trigger={
								<Button type="button" disabled={applyMutation.isPending}>
									{m.admin_curation_apply()}
								</Button>
							}
							title={m.admin_curation_match_confirm_title({ count: previewedForCurrentInput.filePaths.length })}
							description={m.admin_curation_match_confirm_description({ id: previewedForCurrentInput.metadataId })}
							confirmLabel={m.admin_curation_apply()}
							onConfirm={() => detach(apply())}
						/>
					</Card>
				)}
			</div>
		</AdminInfoPanel>
	);
}
