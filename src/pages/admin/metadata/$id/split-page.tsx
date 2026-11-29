import type { MetadataSplitBody } from "@reelvault/sdk/client";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Scissors } from "lucide-react";
import { useState } from "react";
import { useAdminMergeSplit } from "@/client/hooks/use-admin-merge-split";
import { useAdminMetadataEditor } from "@/client/hooks/use-admin-metadata-editor";
import { buildSplitBody } from "@/client/merge-split-payloads";
import { AppLoadingState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminFormSection, AdminSection, AdminStickyActions, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { SplitConflictList, SplitCountsGrid, SplitGroupList } from "./_components/merge-split-preview";

/** Full-page split editor: choose the grouping, preview the proposed titles, then confirm the write. */
export default function MetadataSplitPage() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id_/split" });
	const navigate = useNavigate();
	const { metadataQuery } = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));
	const backToTitle = () => detach(() => navigate({ to: "/admin/metadata/$id", params: { id: metadataId } }));

	if (metadataQuery.isLoading) return <AppLoadingState label={m.admin_metadata_split_title()} className="min-h-screen" />;
	if (metadataQuery.isError || !metadataQuery.data) return <EditorMessage message={m.admin_metadata_failed_to_fetch()} />;

	return <MetadataSplitEditor key={metadataId} metadataId={metadataId} title={metadataQuery.data.title} onDone={backToTitle} />;
}

function MetadataSplitEditor({ metadataId, title, onDone }: { metadataId: string; title: string; onDone: () => void }) {
	const [mode, setMode] = useState<MetadataSplitBody["mode"]>("library");
	const [pathPrefix, setPathPrefix] = useState("");
	const { splitPreviewMutation, splitMutation } = useAdminMergeSplit(metadataId);
	const body = buildSplitBody(mode, pathPrefix);
	const preview = splitPreviewMutation.data;

	const apply = async () => {
		await splitMutation.mutateAsync(body);
		onDone();
	};

	return (
		<AdminEditorPage
			backTo="/admin/metadata/$id"
			backParams={{ id: metadataId }}
			backLabel={m.common_back()}
			icon={Scissors}
			eyebrow={m.admin_media_catalog()}
			title={m.admin_metadata_split_title()}
			description={`${m.admin_metadata_split_description()} ${m.admin_metadata_merge_quoted_title({ title })}`}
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

			{preview && (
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
					onClick={() => splitPreviewMutation.mutate(body)}
				>
					{m.admin_metadata_preview()}
				</AsyncButton>
			</AdminStickyActions>
		</AdminEditorPage>
	);
}
