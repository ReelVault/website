import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";

import { useCurationRuns } from "@/client/hooks/use-admin-curation";
import { useAdminLibraries, useLibraryHealth } from "@/client/hooks/use-libraries";
import { AppErrorState } from "@/components/app-states";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

import { IgnoredAssetsPanel } from "./components/ignored-assets-panel";
import { fileCountOf } from "./components/library-card-utils";
import { LibraryFilterBar, type LibrarySortOption, type LibraryTypeFilter } from "./components/library-filter-bar";
import { LibraryGrid } from "./components/library-grid";
import { LibraryHeader } from "./components/library-header";
import { LibraryHealthPanel } from "./components/library-health-panel";
import { libraryHealthByLibraryId } from "./components/library-health-utils";
import { LibraryKpiGrid } from "./components/library-kpi-grid";
import { LibraryOrderEditor } from "./components/library-order-editor";

const LIBRARY_SORTERS: Record<LibrarySortOption, (a: LibraryWithRelations, b: LibraryWithRelations) => number> = {
	name: (a, b) => a.name.localeCompare(b.name),
	newest: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
	files: (a, b) => fileCountOf(b) - fileCountOf(a),
	size: (a, b) => (b.totalSize ?? 0) - (a.totalSize ?? 0),
};

function countLibraryTypes(libraries: LibraryWithRelations[]) {
	let movieLibs = 0;
	let tvLibs = 0;
	let localLibs = 0;
	for (const lib of libraries) {
		if (lib.type === "movies") movieLibs++;
		if (lib.type === "tv_shows") tvLibs++;
		if (lib.type === "local_videos") localLibs++;
	}

	return { movieLibs, tvLibs, localLibs };
}

function filterAndSortLibraries(libraries: LibraryWithRelations[], search: string, typeFilter: LibraryTypeFilter, sort: LibrarySortOption) {
	const normalizedQuery = search.trim().toLowerCase();
	const filteredLibraries = libraries.filter((lib) => {
		if (typeFilter !== "all" && lib.type !== typeFilter) return false;
		if (!normalizedQuery) return true;

		return lib.name.toLowerCase().includes(normalizedQuery) || lib.paths.some((p) => p.path.toLowerCase().includes(normalizedQuery));
	});

	return toSorted(filteredLibraries, LIBRARY_SORTERS[sort]);
}

export default function AdminLibrariesPage() {
	const {
		libraries,
		total,
		scanLibrary,
		scanningIds,
		scanAllLibraries,
		cancelLibraryScans,
		isScanningAll,
		scanLibraryPath,
		scanningPathIds,
		deleteLibrary,
		deletingIds,
		hasData,
		isLoading,
		error,
		refetch,
	} = useAdminLibraries();

	// Search, type and sort live in the URL so Back/refresh restore them; defaults stay out of it.
	const { q, type, sort: sortParam } = useSearch({ from: "/admin/libraries/" });
	const navigate = useNavigate({ from: "/admin/libraries/" });
	const search = q ?? "";
	const typeFilter: LibraryTypeFilter = type ?? "all";
	const sort: LibrarySortOption = sortParam ?? "name";
	const setSearch = (value: string) => {
		detach(navigate({ search: (prev) => ({ ...prev, q: value || undefined }), replace: true }));
	};
	const setTypeFilter = (value: LibraryTypeFilter) => {
		detach(navigate({ search: (prev) => ({ ...prev, type: value === "all" ? undefined : value }), replace: true }));
	};
	const setSort = (value: LibrarySortOption) => {
		detach(navigate({ search: (prev) => ({ ...prev, sort: value === "name" ? undefined : value }), replace: true }));
	};
	const [ignoredAssetsLibraryId, setIgnoredAssetsLibraryId] = useState<string | null>(null);
	const { decodeCheckMutation } = useCurationRuns();
	const health = useLibraryHealth();
	const [healthLibraryId, setHealthLibraryId] = useState<string | null>(null);
	const healthByLibraryId = libraryHealthByLibraryId(health.data?.data ?? []);

	const handleDelete = (id: string) => deleteLibrary(id);

	const handleScan = (id: string) => detach(scanLibrary(id));
	const handleCancelScans = (id: string) => detach(cancelLibraryScans(id));

	const handlePathScan = (libraryId: string, pathId: string) => detach(scanLibraryPath({ libraryId, pathId }));

	const openEditModal = (lib: LibraryWithRelations) => {
		detach(navigate({ to: "/admin/libraries/$id", params: { id: lib.id } }));
	};

	const openScanFindings = (libraryId: string) => {
		detach(navigate({ to: "/admin/curation", search: { libraryId } }));
	};

	/** The decode check writes its findings into the curation queue, which lists them once it has finished. */
	const handleCheckErrors = (libraryId: string) => {
		decodeCheckMutation.mutate([libraryId]);
	};

	const { movieLibs, tvLibs, localLibs } = countLibraryTypes(libraries);
	const sortedLibraries = filterAndSortLibraries(libraries, search, typeFilter, sort);

	if (error && !hasData) {
		return <AppErrorState title={m.admin_libraries_failed_to_fetch()} error={error} onRetry={() => detach(refetch())} />;
	}

	return (
		<div className="flex flex-col gap-6">
			<LibraryHeader
				total={total}
				onAddClick={() => detach(navigate({ to: "/admin/libraries/new" }))}
				onScanAll={() => scanAllLibraries()}
				isScanningAll={isScanningAll}
			/>

			{!isLoading && libraries.length > 0 && <LibraryKpiGrid libraries={libraries} total={total} />}

			{!isLoading && <LibraryOrderEditor libraries={libraries} />}

			{libraries.length > 0 && (
				<LibraryFilterBar
					typeFilter={typeFilter}
					onTypeFilterChange={setTypeFilter}
					sort={sort}
					onSortChange={setSort}
					search={search}
					onSearchChange={setSearch}
					totalCount={libraries.length}
					movieCount={movieLibs}
					tvCount={tvLibs}
					localCount={localLibs}
				/>
			)}

			<LibraryGrid
				libraries={sortedLibraries}
				isLoading={isLoading}
				scanningIds={scanningIds}
				scanningPathIds={scanningPathIds}
				deletingIds={deletingIds}
				onScan={handleScan}
				onCancelScans={handleCancelScans}
				onPathScan={handlePathScan}
				onDelete={handleDelete}
				onEdit={openEditModal}
				onCheckErrors={handleCheckErrors}
				onShowIgnoredAssets={setIgnoredAssetsLibraryId}
				onShowScanFindings={openScanFindings}
				onAddClick={() => detach(navigate({ to: "/admin/libraries/new" }))}
				hasSearchQuery={Boolean(search.trim()) || typeFilter !== "all"}
				healthByLibraryId={healthByLibraryId}
				onShowHealth={setHealthLibraryId}
			/>

			{healthLibraryId !== null && (
				<LibraryHealthPanel
					libraryName={libraries.find((lib) => lib.id === healthLibraryId)?.name ?? ""}
					health={healthByLibraryId.get(healthLibraryId)}
					isValidating={health.isFetching}
					onValidate={() => detach(health.refetch())}
					onClose={() => setHealthLibraryId(null)}
				/>
			)}
			{ignoredAssetsLibraryId !== null && (
				<IgnoredAssetsPanel libraryId={ignoredAssetsLibraryId} onClose={() => setIgnoredAssetsLibraryId(null)} />
			)}
		</div>
	);
}
