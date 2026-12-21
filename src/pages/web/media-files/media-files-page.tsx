import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";

import { useDetailsMetadata } from "@/client/hooks/use-metadata-queries";
import { useViewer } from "@/client/hooks/use-viewer";
import { AdminRefreshButtons } from "@/components/media-files/media-files-admin-actions";
import { MediaFilesList } from "@/components/media-files/media-files-list";
import { useMediaFiles } from "@/components/media-files/use-media-files";
import { useMediaFilesRefresh } from "@/components/media-files/use-media-files-refresh";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

export default function MediaFilesPage() {
	const { id } = useParams({ from: "/_web/media-files/$id" });
	const { episode, label, q: searchParamQ, page: searchPage } = useSearch({ from: "/_web/media-files/$id" });
	const navigate = useNavigate({ from: "/media-files/$id" });
	const { hasPermission } = useViewer();
	const detailsQuery = useDetailsMetadata(id);
	const title = detailsQuery.data?.title;
	const heading = label ?? m.components_media_files_data_heading();

	usePageTitle(label ?? (title ? m.components_media_files_params_for({ title }) : m.components_media_files_data_heading()));

	const {
		inputValue: searchQuery,
		setInputValue: setSearchQuery,
		debouncedValue,
	} = useDebouncedSearchParam({
		delay: 300,
		onChange: (q) => {
			detach(navigate({ search: (prev) => ({ ...prev, q, page: undefined }), replace: true, resetScroll: false }));
		},
		value: searchParamQ ?? "",
	});
	const appliedSearchQuery = debouncedValue.trim();
	const page = searchPage ?? 1;

	const setPage = (next: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }), resetScroll: false }));
	};

	const { query, files, total, totalPages, retry } = useMediaFiles({
		metadataId: id,
		episodeId: episode,
		q: appliedSearchQuery,
		page,
		enabled: true,
	});
	const refresh = useMediaFilesRefresh({ metadataId: id, episodeId: episode });

	const maxPage = Math.max(1, totalPages);
	useEffect(() => {
		if (query.data === undefined || query.isPlaceholderData || page <= maxPage) return;

		detach(
			navigate({
				search: (prev) => ({ ...prev, page: maxPage > 1 ? maxPage : undefined }),
				replace: true,
				resetScroll: false,
			}),
		);
	}, [maxPage, navigate, page, query.data, query.isPlaceholderData]);

	return (
		<main id="main-content" tabIndex={-1} className="cinema-page">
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
					title={heading}
					actions={
						<>
							{total > 0 && <Badge variant="secondary">{m.common_files_count({ count: total })}</Badge>}
							{hasPermission("metadata.refresh") && <AdminRefreshButtons metadataId={id} episodeId={episode} {...refresh} />}
						</>
					}
				/>

				<section className="cinema-surface overflow-hidden">
					<MediaFilesList
						isPending={query.isPending}
						isError={query.isError}
						isFetching={query.isFetching}
						hasData={query.data !== undefined}
						error={query.error}
						files={files}
						total={total}
						page={page}
						totalPages={totalPages}
						metadataId={id}
						searchQuery={searchQuery}
						appliedSearchQuery={appliedSearchQuery}
						onSearchChange={setSearchQuery}
						onPageChange={setPage}
						onRetry={retry}
					/>
				</section>
			</div>
		</main>
	);
}
