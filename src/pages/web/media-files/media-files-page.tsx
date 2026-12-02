import { Link, useParams, useSearch } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useDetailsView } from "@/client/hooks/use-metadata-queries";
import { useViewer } from "@/client/hooks/use-viewer";
import { AdminRefreshButtons } from "@/components/media-files/media-files-admin-actions";
import { MediaFilesList } from "@/components/media-files/media-files-list";
import { useMediaFiles } from "@/components/media-files/use-media-files";
import { useMediaFilesRefresh } from "@/components/media-files/use-media-files-refresh";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { usePageTitle } from "@/hooks/use-page-title";
import { m } from "@/paraglide/messages";

export default function MediaFilesPage() {
	const { id } = useParams({ from: "/_web/media-files/$id" });
	const { episode, label } = useSearch({ from: "/_web/media-files/$id" });
	const { hasPermission } = useViewer();
	const detailsQuery = useDetailsView(id);
	const title = detailsQuery.data?.metadata.title;

	usePageTitle(title ? m.components_media_files_params_for({ title }) : m.components_media_files_data_heading());

	const { query, files, filteredFiles, searchQuery, setSearchQuery, retry } = useMediaFiles({
		metadataId: id,
		episodeId: episode,
		enabled: true,
	});
	const refresh = useMediaFilesRefresh({ metadataId: id, episodeId: episode });

	return (
		<main className="cinema-page">
			<div className="cinema-shell flex flex-col gap-8">
				<Link
					to="/details/$id"
					params={{ id }}
					className="text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-2 text-sm transition-colors"
				>
					<ArrowLeft className="size-4" aria-hidden="true" />
					{m.common_back()}
				</Link>

				<PageHeader
					contained={false}
					title={m.components_media_files_data_heading()}
					description={
						<>
							{label && <span className="text-foreground block font-semibold">{label}</span>}
							<span className="block">
								{title ? m.components_media_files_params_for({ title }) : m.components_media_files_params_quality_heading()}
							</span>
						</>
					}
					actions={
						<>
							{files.length > 0 && <Badge variant="secondary">{m.common_files_count({ count: files.length })}</Badge>}
							{hasPermission("metadata.refresh") && <AdminRefreshButtons metadataId={id} episodeId={episode} {...refresh} />}
						</>
					}
				/>

				<section className="cinema-surface overflow-hidden">
					<MediaFilesList
						isPending={query.isPending}
						isError={query.isError}
						error={query.error}
						files={files}
						filteredFiles={filteredFiles}
						metadataId={id}
						searchQuery={searchQuery}
						onSearchChange={setSearchQuery}
						onRetry={retry}
					/>
				</section>
			</div>
		</main>
	);
}
