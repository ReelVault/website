import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowLeft, Layers } from "lucide-react";
import { useAdminMediaFile } from "@/client/hooks/use-admin-media";
import { AppErrorState } from "@/components/app-states";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

export default function MediaReassignPage() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id_/reassign" });
	const navigate = useNavigate();
	const mediaQuery = useAdminMediaFile(mediaFileId);

	if (mediaQuery.isLoading) {
		return (
			<div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 sm:px-6">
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
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6">
			<Button
				tone="muted"
				variant="ghost"
				size="sm"
				className="w-fit"
				nativeButton={false}
				render={<Link to="/admin/media/$id" params={{ id: mediaFileId }} />}
			>
				<ArrowLeft className="size-3.5" aria-hidden="true" />
				<span>{m.common_back()}</span>
			</Button>

			<header className="flex flex-col gap-2">
				<h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
					<Layers className="text-primary size-5" aria-hidden="true" />
					{m.components_reassign_dialog_title()}
				</h1>
				<p className="text-muted-foreground text-sm">
					{m.components_reassign_dialog_desc_1()} <span className="text-foreground font-mono">{file.fileName}</span>{" "}
					{m.components_reassign_dialog_desc_2()}
				</p>
			</header>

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
