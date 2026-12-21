import { useNavigate, useParams } from "@tanstack/react-router";

import { useAdminMediaFile, useMediaFileLibrary } from "@/client/hooks/use-admin-media";
import { AppErrorState } from "@/components/app-states";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminPageHeader, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

export default function MediaReassignPage() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id_/reassign" });
	const navigate = useNavigate();
	const mediaQuery = useAdminMediaFile(mediaFileId);
	const libraryQuery = useMediaFileLibrary(mediaQuery.data?.libraryId);

	if (mediaQuery.isLoading || libraryQuery.isLoading) {
		return (
			<div className="flex flex-col gap-4">
				<Skeleton className="h-8 w-32" />
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-48 w-full" />
			</div>
		);
	}

	if (!mediaQuery.data) {
		return (
			<AppErrorState title={m.admin_media_failed_to_fetch_info()} error={mediaQuery.error} onRetry={() => detach(mediaQuery.refetch())} />
		);
	}

	const file = mediaQuery.data;
	const mediaType = libraryQuery.data?.type === "movies" ? "movie" : "tv_show";

	return (
		<div className="flex flex-col gap-6">
			{mediaQuery.isError && <EditorMessage message={m.admin_media_failed_to_fetch_info()} onRetry={() => detach(mediaQuery.refetch())} />}
			<AdminBackLink to="/admin/media/$id" label={m.common_back()} params={{ id: mediaFileId }} />
			<AdminPageHeader title={m.components_reassign_dialog_title()} />

			<ReassignMediaFilePanel
				key={mediaFileId}
				mediaFileId={mediaFileId}
				fileName={file.fileName}
				mediaType={mediaType}
				variant="page"
				onSuccess={() => detach(() => navigate({ to: "/admin/media/$id", params: { id: mediaFileId } }))}
			/>
		</div>
	);
}
