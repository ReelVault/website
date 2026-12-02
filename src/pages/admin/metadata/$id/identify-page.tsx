import { useNavigate, useParams } from "@tanstack/react-router";
import { Film, Tv } from "lucide-react";
import { useAdminMetadataEditor } from "@/client/hooks/use-admin-metadata-editor";
import { IdentifyPanel } from "@/components/identify/identify-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminPageHeader, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

export default function MetadataIdentifyPage() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id_/identify" });
	const navigate = useNavigate();
	const { metadataQuery } = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));

	if (metadataQuery.isLoading) {
		return (
			<div className="flex flex-col gap-4">
				<Skeleton className="h-8 w-32" />
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-48 w-full" />
			</div>
		);
	}

	if (metadataQuery.isError || !metadataQuery.data) {
		return <EditorMessage message={m.admin_metadata_failed_to_fetch()} />;
	}

	const metadata = metadataQuery.data;
	const year = metadata.releaseDate ? Number(metadata.releaseDate.slice(0, 4)) : undefined;
	const TypeIcon = metadata.type === "movie" ? Film : Tv;

	return (
		<div className="flex flex-col gap-6">
			<AdminBackLink to="/admin/metadata/$id" label={m.common_back()} params={{ id: metadataId }} />
			<AdminPageHeader
				icon={TypeIcon}
				eyebrow={m.admin_metadata_edit()}
				title={m.identify_dialog_change_match()}
				description={year ? `${metadata.title} · ${year}` : metadata.title}
			/>

			<IdentifyPanel
				key={metadataId}
				metadataId={metadataId}
				mediaType={metadata.type}
				initialTitle={metadata.title}
				initialYear={year}
				variant="page"
				onApplied={() => detach(() => navigate({ to: "/admin/metadata/$id", params: { id: metadataId } }))}
			/>
		</div>
	);
}
