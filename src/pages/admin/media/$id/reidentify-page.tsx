import { useNavigate, useParams } from "@tanstack/react-router";

import { useAdminMediaFile, useMediaFileLibrary } from "@/client/hooks/use-admin-media";
import { useMetadata } from "@/client/hooks/use-metadata-queries";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { IdentifyPanel } from "@/components/identify/identify-panel";
import { detach } from "@/lib/detach";
import { AdminEditorLoadingFrame, AdminEditorPage, AdminSection, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

/** Full-page re-identify: reuse the shared identify flow for the title linked to this file. */
export default function MediaFileReidentifyPage() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id_/reidentify" });
	const navigate = useNavigate();
	const mediaQuery = useAdminMediaFile(mediaFileId);
	const libraryQuery = useMediaFileLibrary(mediaQuery.data?.libraryId);

	// The frame paints while the media file loads. Once it lands, the editor
	// (and its own metadata section) mounts without waiting for the library
	// query — library only picks the panel's media type, keyed below so a
	// late library answer remounts the panel with the correct type.
	if (mediaQuery.isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/media/$id"
				backParams={{ id: mediaFileId }}
				backLabel={m.common_back()}
				title={m.components_media_file_reidentify()}
				label={m.components_media_file_reidentify()}
			/>
		);
	}

	if (!mediaQuery.data) {
		return (
			<AppErrorState title={m.admin_media_failed_to_fetch_info()} error={mediaQuery.error} onRetry={() => detach(mediaQuery.refetch())} />
		);
	}

	const file = mediaQuery.data;

	return (
		<div className="flex flex-col gap-6">
			{mediaQuery.isError && <EditorMessage message={m.admin_media_failed_to_fetch_info()} onRetry={() => detach(mediaQuery.refetch())} />}
			<ReidentifyEditor
				key={mediaFileId}
				mediaFileId={mediaFileId}
				metadataId={file.metadataId}
				mediaType={libraryQuery.data?.type === "movies" ? "movie" : "tv_show"}
				onDone={() => detach(() => navigate({ to: "/admin/media/$id", params: { id: mediaFileId } }))}
			/>
		</div>
	);
}

function ReidentifyEditor({
	mediaFileId,
	metadataId,
	mediaType,
	onDone,
}: {
	mediaFileId: string;
	metadataId: string;
	mediaType: "movie" | "tv_show";
	onDone: () => void;
}) {
	const metadataQuery = useMetadata(metadataId);

	return (
		<AdminEditorPage
			backTo="/admin/media/$id"
			backParams={{ id: mediaFileId }}
			backLabel={m.common_back()}
			title={m.components_media_file_reidentify()}
		>
			{metadataQuery.isLoading && <AppLoadingState label={m.components_media_file_reidentify()} />}
			{!metadataQuery.data ? (
				<EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(metadataQuery.refetch())} />
			) : (
				<AdminSection title={metadataQuery.data.title}>
					{metadataQuery.isError && (
						<EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(metadataQuery.refetch())} />
					)}
					<IdentifyPanel
						key={`${metadataId}:${mediaType}`}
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
