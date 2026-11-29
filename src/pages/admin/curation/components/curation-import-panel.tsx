import { Upload } from "lucide-react";
import { useState } from "react";
import { buildImportBody } from "@/client/curation-payloads";
import { useCurationImport } from "@/client/hooks/use-admin-curation";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AdminInfoPanel } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface CurationImportPanelProps {
	libraryId: string;
	filePath: string;
	onClose: () => void;
}

/** Inline manual import: create a playable file from an unmatched path. */
export function CurationImportPanel({ libraryId, filePath, onClose }: CurationImportPanelProps) {
	const [library, setLibrary] = useState(libraryId);
	const [path, setPath] = useState(filePath);
	const [metadataId, setMetadataId] = useState("");
	const [title, setTitle] = useState("");
	const { importMutation } = useCurationImport();
	const result = importMutation.data;
	const canImport = library.trim() !== "" && path.trim() !== "";

	return (
		<AdminInfoPanel
			title={m.admin_curation_import_title()}
			description={m.admin_curation_import_description()}
			defaultOpen
		>
			<div className="flex flex-col gap-4">
				<div className="flex flex-col gap-3">
					<Field className="gap-2">
						<FieldLabel>{m.admin_curation_import_library()}</FieldLabel>
						<Input value={library} onChange={(event) => setLibrary(event.target.value)} aria-label={m.admin_curation_import_library()} />
					</Field>
					<Field className="gap-2">
						<FieldLabel>{m.admin_curation_import_file_path()}</FieldLabel>
						<Input value={path} onChange={(event) => setPath(event.target.value)} aria-label={m.admin_curation_import_file_path()} />
					</Field>
					<Field className="gap-2">
						<FieldLabel>{m.admin_curation_import_metadata_id()}</FieldLabel>
						<Input
							value={metadataId}
							onChange={(event) => setMetadataId(event.target.value)}
							aria-label={m.admin_curation_import_metadata_id()}
						/>
						<p className="text-muted-foreground text-xs">{m.admin_curation_import_identifier_hint()}</p>
					</Field>
					<Field className="gap-2">
						<FieldLabel>{m.admin_curation_import_new_title()}</FieldLabel>
						<Input value={title} onChange={(event) => setTitle(event.target.value)} aria-label={m.admin_curation_import_new_title()} />
					</Field>
				</div>

				{result && (
					<div className="border-border/80 bg-muted/30 flex flex-col gap-1 rounded-xl border p-3 text-sm" role="status">
						<p>
							{result.created ? m.admin_curation_import_created() : m.admin_curation_import_linked()}{" "}
							{m.admin_curation_import_result_id({ id: result.metadataId })}
						</p>
						<p className="text-muted-foreground text-xs">{m.admin_curation_audit_note()}</p>
					</div>
				)}

				<div className="flex flex-wrap items-center gap-2">
					<AsyncButton
						type="button"
						disabled={!canImport}
						isPending={importMutation.isPending}
						pendingLabel={m.admin_curation_importing()}
						onClick={() => importMutation.mutate(buildImportBody(library.trim(), path.trim(), metadataId.trim(), title.trim()))}
					>
						<Upload className="size-4" aria-hidden="true" />
						{m.admin_curation_import()}
					</AsyncButton>
					<Button type="button" variant="ghost" onClick={onClose}>
						{m.common_close()}
					</Button>
				</div>
			</div>
		</AdminInfoPanel>
	);
}
