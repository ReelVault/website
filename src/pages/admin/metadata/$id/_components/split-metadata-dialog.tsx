import { Scissors } from "lucide-react";
import { useState } from "react";
import type { SplitMode } from "@/client/admin-merge-split-api";
import { useAdminMergeSplit } from "@/client/hooks/use-admin-merge-split";
import { buildSplitBody } from "@/client/merge-split-payloads";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { SplitConflictList, SplitCountsGrid, SplitGroupList } from "./merge-split-preview";

/** DEC-02: folder groups tagged with provider ids are grouped by provider id before the split is applied. */
export function SplitMetadataDialog({
	metadataId,
	open,
	onOpenChange,
}: {
	metadataId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const [mode, setMode] = useState<SplitMode>("library");
	const [pathPrefix, setPathPrefix] = useState("");
	const { splitPreviewMutation, splitMutation } = useAdminMergeSplit(metadataId);
	const body = buildSplitBody(mode, pathPrefix);
	const preview = splitPreviewMutation.data;

	const apply = async () => {
		await splitMutation.mutateAsync(body);
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] w-full overflow-y-auto sm:max-w-2xl">
				<DialogHeader className="gap-1.5 border-b">
					<DialogTitle>{m.admin_metadata_split_title()}</DialogTitle>
					<DialogDescription>{m.admin_metadata_split_description()}</DialogDescription>
				</DialogHeader>

				<fieldset className="flex flex-col gap-2">
					<legend className="text-sm font-medium">{m.admin_metadata_split_mode()}</legend>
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

				<AsyncButton
					type="button"
					variant="outline"
					isPending={splitPreviewMutation.isPending}
					pendingLabel={m.admin_metadata_previewing()}
					onClick={() => splitPreviewMutation.mutate(body)}
				>
					{m.admin_metadata_preview()}
				</AsyncButton>

				{preview && (
					<div className="border-border/80 flex flex-col gap-3 rounded-xl border p-4">
						<p className="text-sm font-medium">{m.admin_metadata_split_preview_result()}</p>
						<p className="text-muted-foreground text-xs">{preview.summary}</p>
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
