import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAdminLibraries, useCheckLibraryErrors, useLibraryHealth } from "@/client/hooks/use-libraries";
import { AppErrorState } from "@/components/app-states";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";
import { IgnoredAssetsPanel } from "./components/ignored-assets-panel";
import { fileCountOf } from "./components/library-card-utils";
import { LibraryErrorsCheckPanel } from "./components/library-errors-check-panel";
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
		isLoading,
		error,
		refetch,
	} = useAdminLibraries();

	const [search, setSearch] = useState("");
	const [typeFilter, setTypeFilter] = useState<LibraryTypeFilter>("all");
	const [sort, setSort] = useState<LibrarySortOption>("name");
	const navigate = useNavigate();
	const [ignoredAssetsLibraryId, setIgnoredAssetsLibraryId] = useState<string | null>(null);
	const checkErrorsMutation = useCheckLibraryErrors();
	const health = useLibraryHealth();
	const [healthLibraryId, setHealthLibraryId] = useState<string | null>(null);
	const [errorsCheckOperationId, setErrorsCheckOperationId] = useState<string | null>(null);
	const healthByLibraryId = libraryHealthByLibraryId(health.data?.data ?? []);

	const handleDelete = (id: string) => deleteLibrary(id);

	const handleScan = (id: string) => detach(scanLibrary(id));
	const handleCancelScans = (id: string) => detach(cancelLibraryScans(id));

	const handlePathScan = (libraryId: string, pathId: string) => detach(scanLibraryPath({ libraryId, pathId }));

	const openEditModal = (lib: LibraryWithRelations) => {
		detach(navigate({ to: "/admin/libraries/$id", params: { id: lib.id } }));
	};

	const openScanFindings = (libraryId: string) => {
		detach(navigate({ to: "/admin/libraries/$id/findings", params: { id: libraryId }, search: { status: "active" } }));
	};

	/** Queues the check and reveals its result panel, which follows the check until it has completed. */
	const queueErrorsCheck = async (libraryPaths: string[]) => {
		try {
			const queued = await checkErrorsMutation.mutateAsync(libraryPaths);
			setErrorsCheckOperationId(queued.operationId);
		} catch {
			// Toast is handled by hook
		}
	};

	const handleCheckErrors = (libraryPaths: string[]) => {
		if (libraryPaths.length === 0) {
			return;
		}

		detach(queueErrorsCheck(libraryPaths));
	};

	let movieLibs = 0;
	let tvLibs = 0;
	let localLibs = 0;
	for (const lib of libraries) {
		if (lib.type === "movies") movieLibs++;

		if (lib.type === "tv_shows") tvLibs++;

		if (lib.type === "local_videos") localLibs++;
	}

	const normalizedQuery = search.trim().toLowerCase();
	const filteredLibraries = libraries.filter((lib) => {
		if (typeFilter !== "all" && lib.type !== typeFilter) return false;

		if (!normalizedQuery) return true;

		return lib.name.toLowerCase().includes(normalizedQuery) || lib.paths.some((p) => p.path.toLowerCase().includes(normalizedQuery));
	});
	const sortedLibraries = toSorted(filteredLibraries, LIBRARY_SORTERS[sort]);

	if (error) {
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
			{errorsCheckOperationId !== null && (
				<LibraryErrorsCheckPanel operationId={errorsCheckOperationId} onClose={() => setErrorsCheckOperationId(null)} />
			)}
			{ignoredAssetsLibraryId !== null && (
				<IgnoredAssetsPanel libraryId={ignoredAssetsLibraryId} onClose={() => setIgnoredAssetsLibraryId(null)} />
			)}
		</div>
	);
}
