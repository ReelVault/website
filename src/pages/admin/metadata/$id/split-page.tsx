import type { MetadataSplitBody } from "@reelvault/sdk/client";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Scissors } from "lucide-react";
import { useState } from "react";

import { useAdminMergeSplit } from "@/client/hooks/use-admin-merge-split";
import { useAdminMetadataEditor } from "@/client/hooks/use-admin-metadata-editor";
import { buildSplitBody } from "@/client/merge-split-payloads";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import {
	AdminEditorLoadingFrame,
	AdminEditorPage,
	AdminFormSection,
	AdminSection,
	AdminStickyActions,
	EditorMessage,
} from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { SplitConflictList, SplitCountsGrid, SplitGroupList } from "./_components/merge-split-preview";

/** Full-page split editor: choose the grouping, preview the proposed titles, then confirm the write. */
export default function MetadataSplitPage() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id_/split" });
	const navigate = useNavigate();
	const { metadataQuery } = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));
	const backToTitle = () => detach(() => navigate({ to: "/admin/metadata/$id", params: { id: metadataId } }));

	if (metadataQuery.isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/metadata/$id"
				backParams={{ id: metadataId }}
				backLabel={m.common_back()}
				title={m.admin_metadata_split_title()}
				label={m.admin_metadata_split_title()}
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
			<MetadataSplitEditor key={metadataId} metadataId={metadataId} onDone={backToTitle} />
		</div>
	);
}

function MetadataSplitEditor({ metadataId, onDone }: { metadataId: string; onDone: () => void }) {
	const [mode, setMode] = useState<MetadataSplitBody["mode"]>("library");
	const [pathPrefix, setPathPrefix] = useState("");
	const [previewedBody, setPreviewedBody] = useState<MetadataSplitBody | null>(null);
	const { splitPreviewMutation, splitMutation } = useAdminMergeSplit(metadataId);
	const body = buildSplitBody(mode, pathPrefix);
	const preview = splitPreviewMutation.data;
	// The preview belongs to the body it was taken for; a changed mode or prefix
	// hides it (and its confirmation) until the user previews again.
	const previewMatchesBody = previewedBody !== null && previewedBody.mode === body.mode && previewedBody.pathPrefix === body.pathPrefix;

	const apply = async () => {
		if (!previewedBody) return;

		await splitMutation.mutateAsync(previewedBody);
		onDone();
	};

	return (
		<AdminEditorPage
			backTo="/admin/metadata/$id"
			backParams={{ id: metadataId }}
			backLabel={m.common_back()}
			title={m.admin_metadata_split_title()}
		>
			<AdminFormSection title={m.admin_metadata_split_mode()}>
				<fieldset className="flex flex-col gap-2">
					<legend className="sr-only">{m.admin_metadata_split_mode()}</legend>
					<label className="flex items-start gap-2.5">
						<input
							type="radio"
							name="metadata-split-mode"
							value="library"
							checked={mode === "library"}
							onChange={() => setMode("library")}
							className="mt-1"
						/>
						<span className="flex flex-col">
							<span className="text-sm font-medium">{m.admin_metadata_split_mode_library()}</span>
							<span className="text-muted-foreground text-xs">{m.admin_metadata_split_mode_library_hint()}</span>
						</span>
					</label>
					<label className="flex items-start gap-2.5">
						<input
							type="radio"
							name="metadata-split-mode"
							value="folder"
							checked={mode === "folder"}
							onChange={() => setMode("folder")}
							className="mt-1"
						/>
						<span className="flex flex-col">
							<span className="text-sm font-medium">{m.admin_metadata_split_mode_folder()}</span>
							<span className="text-muted-foreground text-xs">{m.admin_metadata_split_mode_folder_hint()}</span>
						</span>
					</label>
				</fieldset>

				{mode === "folder" && (
					<Field className="gap-2">
						<FieldLabel>{m.admin_metadata_split_path_prefix()}</FieldLabel>
						<Input
							value={pathPrefix}
							onChange={(event) => setPathPrefix(event.target.value)}
							placeholder={m.admin_metadata_split_path_prefix_placeholder()}
							aria-label={m.admin_metadata_split_path_prefix()}
						/>
						<p className="text-muted-foreground text-xs">{m.admin_metadata_split_path_prefix_hint()}</p>
					</Field>
				)}
			</AdminFormSection>

			{preview && previewMatchesBody && (
				<AdminSection title={m.admin_metadata_split_preview_result()} description={preview.summary}>
					<div className="flex flex-col gap-3">
						<SplitCountsGrid counts={preview.counts} />
						<SplitGroupList groups={preview.groups} />
						<SplitConflictList conflicts={preview.conflicts} />
						<p className="text-muted-foreground text-xs">{m.admin_metadata_split_audit_note()}</p>
						<ConfirmAction
							trigger={
								<Button type="button" disabled={splitMutation.isPending}>
									<Scissors className="size-4" aria-hidden="true" />
									{m.admin_metadata_split_confirm()}
								</Button>
							}
							title={m.admin_metadata_split_confirm_title()}
							description={m.admin_metadata_split_confirm_description({ count: preview.counts.groupsCreated })}
							confirmLabel={m.admin_metadata_split_confirm()}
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
					isPending={splitPreviewMutation.isPending}
					pendingLabel={m.admin_metadata_previewing()}
					onClick={() => {
						setPreviewedBody(body);
						splitPreviewMutation.mutate(body);
					}}
				>
					{m.admin_metadata_preview()}
				</AsyncButton>
			</AdminStickyActions>
		</AdminEditorPage>
	);
}
