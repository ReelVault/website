import { useNavigate, useParams } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useAdminMediaFile } from "@/client/hooks/use-admin-media";
import { useMetadata } from "@/client/hooks/use-metadata-queries";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { IdentifyPanel } from "@/components/identify/identify-panel";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminSection, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

/** Full-page re-identify: reuse the shared identify flow for the title linked to this file. */
export default function MediaFileReidentifyPage() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id_/reidentify" });
	const navigate = useNavigate();
	const mediaQuery = useAdminMediaFile(mediaFileId);

	if (mediaQuery.isLoading) return <AppLoadingState label={m.components_media_file_reidentify()} className="min-h-screen" />;
	if (mediaQuery.isError || !mediaQuery.data) {
		return <AppErrorState title={m.admin_media_failed_to_fetch_info()} error={mediaQuery.error} />;
	}

	const file = mediaQuery.data;

	return (
		<ReidentifyEditor
			key={mediaFileId}
			mediaFileId={mediaFileId}
			metadataId={file.metadataId}
			mediaType={file.library.type === "movies" ? "movie" : "tv_show"}
			fileName={file.fileName}
			onDone={() => detach(() => navigate({ to: "/admin/media/$id", params: { id: mediaFileId } }))}
		/>
	);
}

function ReidentifyEditor({
	mediaFileId,
	metadataId,
	mediaType,
	fileName,
	onDone,
}: {
	mediaFileId: string;
	metadataId: string;
	mediaType: "movie" | "tv_show";
	fileName: string;
	onDone: () => void;
}) {
	const metadataQuery = useMetadata(metadataId);

	return (
		<AdminEditorPage
			backTo="/admin/media/$id"
			backParams={{ id: mediaFileId }}
			backLabel={m.common_back()}
			icon={Search}
			eyebrow={m.admin_media_catalog()}
			title={m.components_media_file_reidentify()}
			description={`${fileName} — ${m.admin_media_reidentify_page_description()}`}
		>
			{metadataQuery.isLoading && <AppLoadingState label={m.components_media_file_reidentify()} />}
			{metadataQuery.isError || !metadataQuery.data ? (
				<EditorMessage message={m.admin_metadata_failed_to_fetch()} />
			) : (
				<AdminSection title={metadataQuery.data.title}>
					<IdentifyPanel
						key={metadataId}
						metadataId={metadataId}
						mediaType={mediaType}
						initialTitle={metadataQuery.data.title}
						initialYear={metadataQuery.data.releaseDate ? Number(metadataQuery.data.releaseDate.slice(0, 4)) : undefined}
						variant="page"
						onApplied={onDone}
					/>
				</AdminSection>
			)}
		</AdminEditorPage>
	);
}
