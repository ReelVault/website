import { useNavigate, useParams } from "@tanstack/react-router";
import { Layers } from "lucide-react";
import { useAdminMediaFile } from "@/client/hooks/use-admin-media";
import { AppErrorState } from "@/components/app-states";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminPageHeader } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

export default function MediaReassignPage() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id_/reassign" });
	const navigate = useNavigate();
	const mediaQuery = useAdminMediaFile(mediaFileId);

	if (mediaQuery.isLoading) {
		return (
			<div className="flex flex-col gap-4">
				<Skeleton className="h-8 w-32" />
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-48 w-full" />
			</div>
		);
	}

	if (mediaQuery.isError || !mediaQuery.data) {
		return <AppErrorState title={m.admin_media_failed_to_fetch_info()} error={mediaQuery.error} />;
	}

	const file = mediaQuery.data;
	const mediaType = file.library.type === "movies" ? "movie" : "tv_show";

	return (
		<div className="flex flex-col gap-6">
			<AdminBackLink to="/admin/media/$id" label={m.common_back()} params={{ id: mediaFileId }} />
			<AdminPageHeader
				icon={Layers}
				eyebrow={m.admin_media_edit_file()}
				title={m.components_reassign_dialog_title()}
				description={
					<>
						{m.components_reassign_dialog_desc_1()} <span className="text-foreground font-mono">{file.fileName}</span>{" "}
						{m.components_reassign_dialog_desc_2()}
					</>
				}
			/>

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
