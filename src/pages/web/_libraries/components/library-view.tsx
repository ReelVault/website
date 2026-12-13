import type { LibraryType } from "@reelvault/sdk";
import { useLocation } from "@tanstack/react-router";
import { useLibraryData } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { LIBRARY_METADATA_TYPES } from "@/utils/library-kind";
import { LibraryLayout } from "./library-layout";
import { useLibraryLogic } from "./use-library-logic";

function LibraryViewSkeleton() {
	return (
		<div className="cinema-page" role="status" aria-busy="true" aria-label={m.web_loading_libraries()}>
			<div className="cinema-canvas flex flex-col gap-3 pb-6">
				<Skeleton className="h-5 w-32" />
				<Skeleton className="h-12 w-72 sm:h-14 sm:w-96" />
			</div>
			<div className="border-y">
				<div className="cinema-canvas flex flex-wrap items-center gap-2 py-3">
					<Skeleton className="h-10 min-w-56 flex-1" />
					<Skeleton className="h-10 w-28" />
				</div>
			</div>
			<main id="main-content" tabIndex={-1} className="cinema-canvas py-8">
				<div className="poster-shelf">
					{["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"].map((placeholder) => (
						<div key={placeholder} className="flex flex-col gap-3">
							<Skeleton className="aspect-2/3 w-full" />
							<Skeleton className="h-4 w-3/4" />
						</div>
					))}
				</div>
			</main>
		</div>
	);
}

export function LibraryView({ id, libraryType }: { id: string; libraryType: LibraryType }) {
	// A navbar quick-access link carries a preset marker; a new one remounts the filters from the URL.
	const preset = useLocation({ select: (location) => location.state.libraryPreset });

	return <LibraryViewGate key={preset ?? ""} id={id} libraryType={libraryType} />;
}

function LibraryViewGate({ id, libraryType }: { id: string; libraryType: LibraryType }) {
	const { library, allLibraries, isLoading, error, refetch } = useLibraryData(id, libraryType);
	// The filter logic (and its facets/genres queries) mounts with the view, not after the library
	// gate lifts, so those counts land with the grid instead of one wave later. The metadata type
	// follows the library record once known; routes always name the matching kind.
	const logic = useLibraryLogic(id, LIBRARY_METADATA_TYPES[library?.type ?? libraryType]);

	let title = "...";
	if (library) title = library.name;

	usePageTitle(title);

	if (isLoading) return <LibraryViewSkeleton />;

	if (error || !library) {
		return (
			<main id="main-content" tabIndex={-1} className="cinema-canvas flex min-h-screen items-center justify-center py-16">
				{error ? (
					<AppErrorState
						title={m.web_library_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => {
							detach(refetch());
						}}
					/>
				) : (
					<AppEmptyState title={m.web_library_not_found()} description={m.web_select_other_library()} />
				)}
			</main>
		);
	}

	return <LibraryLayout currentLibrary={library} allLibraries={allLibraries} logic={logic} />;
}
