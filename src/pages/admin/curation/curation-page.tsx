import { useNavigate, useSearch } from "@tanstack/react-router";
import { ClipboardCheck, FileQuestion, Lock, LockOpen, Upload } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import type { CurationFinding, CurationItemResult } from "@/client/admin-curation-api";
import { buildBlockBody, selectedPaths } from "@/client/curation-payloads";
import { useCurationBlock, useCurationFindings } from "@/client/hooks/use-admin-curation";
import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminPageHeader } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import type { CurationPageSearch } from "@/types/search-params";
import { CurationFilterBar } from "./components/curation-filter-bar";
import { CurationFindingsList } from "./components/curation-findings-list";
import { CurationImportPanel } from "./components/curation-import-panel";
import { CurationMatchPanel } from "./components/curation-match-panel";
import { CurationResultList } from "./components/curation-result-list";

/** The report is server-paged; selection is the only list state kept in the browser. */
export default function CurationPage() {
	const search = useSearch({ from: "/admin/curation" });
	const navigate = useNavigate({ from: "/admin/curation" });
	const debouncedQ = useDebounce({ value: search.q ?? "", delay: 400 });
	const filters: CurationPageSearch = {
		...(search.libraryId === undefined ? {} : { libraryId: search.libraryId }),
		...(search.status === undefined ? {} : { status: search.status }),
		...(search.reason === undefined ? {} : { reason: search.reason }),
		...(search.blocked === undefined ? {} : { blocked: search.blocked }),
		...(debouncedQ === "" ? {} : { q: debouncedQ }),
		...(search.page === undefined ? {} : { page: search.page }),
	};
	const { data, isLoading, isError, error, refetch } = useCurationFindings(filters);
	const { libraries } = useAdminLibraries();
	const { blockMutation } = useCurationBlock();

	const [selected, setSelected] = useState<CurationFinding[]>([]);
	const [activePanel, setActivePanel] = useState<"match" | "import" | null>(null);
	const [blockResult, setBlockResult] = useState<CurationItemResult[] | null>(null);

	usePageTitle(m.admin_curation_title());

	const items = data?.data ?? [];
	const totalPages = data?.totalPages ?? 1;
	const selectionLibraries = [...new Set(selected.map((item) => item.libraryId))];
	const selectionLibraryId = selectionLibraries[0] ?? "";
	const mixedLibraries = selectionLibraries.length > 1;
	const canActOnSelection = selected.length > 0 && !mixedLibraries;

	const updateFilters = (patch: Partial<CurationPageSearch>) => {
		detach(navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }), replace: true }));
	};
	const changePage = (page: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }) }));
	};
	const toggleFinding = (finding: CurationFinding) => {
		setSelected((current) =>
			current.some((item) => item.filePath === finding.filePath)
				? current.filter((item) => item.filePath !== finding.filePath)
				: [...current, finding],
		);
	};
	const toggleAllOnPage = () => {
		const pageItems = data?.data ?? [];
		const allSelected = pageItems.length > 0 && pageItems.every((item) => selected.some((chosen) => chosen.filePath === item.filePath));
		setSelected((current) => {
			if (allSelected) {
				const paths = new Set(pageItems.map((item) => item.filePath));
				return current.filter((item) => !paths.has(item.filePath));
			}
			return [...current, ...pageItems.filter((item) => !current.some((chosen) => chosen.filePath === item.filePath))];
		});
	};
	const applyBlock = async (blocked: boolean) => {
		const response = await blockMutation.mutateAsync(buildBlockBody(selectionLibraryId, selectedPaths(selected), blocked, false));
		setBlockResult(response.results);
		setSelected([]);
	};

	let findingsView: ReactNode;
	if (isLoading) {
		findingsView = <AppLoadingState />;
	} else if (isError) {
		findingsView = <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	} else if (items.length === 0) {
		findingsView = (
			<AppEmptyState icon={FileQuestion} title={m.admin_curation_empty()} description={m.admin_curation_empty_description()} />
		);
	} else {
		findingsView = (
			<>
				<CurationFindingsList
					items={items}
					selected={new Set(selected.map((item) => item.filePath))}
					onToggle={toggleFinding}
					onToggleAll={toggleAllOnPage}
				/>
				<SimplePagination currentPage={search.page ?? 1} totalPages={totalPages} isLoading={isLoading} onPageChange={changePage} />
			</>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				icon={ClipboardCheck}
				eyebrow={m.admin_media_catalog()}
				title={m.admin_curation_title()}
				count={data?.total}
				description={m.admin_curation_description()}
			/>

			<CurationFilterBar
				filters={search}
				libraries={libraries}
				onChange={updateFilters}
				onReset={() => detach(navigate({ search: {}, replace: true }))}
			/>

			<div className="border-border/80 bg-card flex flex-wrap items-center gap-2 rounded-xl border p-3">
				<span className="text-sm font-medium">{m.admin_curation_selected_count({ count: selected.length })}</span>
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={!canActOnSelection}
					onClick={() => setActivePanel((current) => (current === "match" ? null : "match"))}
				>
					{m.admin_curation_match()}
				</Button>
				<ConfirmAction
					trigger={
						<Button type="button" size="sm" variant="outline" disabled={!canActOnSelection}>
							<Lock className="size-3.5" aria-hidden="true" />
							{m.admin_curation_block()}
						</Button>
					}
					title={m.admin_curation_block_confirm_title()}
					description={m.admin_curation_block_confirm_description({ count: selected.length })}
					confirmLabel={m.admin_curation_block()}
					onConfirm={() => detach(applyBlock(true))}
				/>
				<ConfirmAction
					trigger={
						<Button type="button" size="sm" variant="outline" disabled={!canActOnSelection}>
							<LockOpen className="size-3.5" aria-hidden="true" />
							{m.admin_curation_unblock()}
						</Button>
					}
					title={m.admin_curation_unblock_confirm_title()}
					description={m.admin_curation_unblock_confirm_description({ count: selected.length })}
					confirmLabel={m.admin_curation_unblock()}
					onConfirm={() => detach(applyBlock(false))}
				/>
				<Button
					type="button"
					size="sm"
					variant="outline"
					onClick={() => setActivePanel((current) => (current === "import" ? null : "import"))}
				>
					<Upload className="size-3.5" aria-hidden="true" />
					{m.admin_curation_import()}
				</Button>
				{selected.length > 0 && (
					<Button type="button" size="sm" variant="ghost" onClick={() => setSelected([])}>
						{m.admin_curation_clear_selection()}
					</Button>
				)}
				{mixedLibraries && <p className="text-warning text-xs">{m.admin_curation_mixed_libraries()}</p>}
			</div>

			{activePanel === "match" && (
				<CurationMatchPanel
					key={`match:${selectionLibraryId}`}
					selected={selected}
					onApplied={() => setSelected([])}
					onClose={() => setActivePanel(null)}
				/>
			)}
			{activePanel === "import" && (
				<CurationImportPanel
					key={`import:${selectionLibraryId}:${selected[0]?.filePath ?? ""}`}
					libraryId={selectionLibraryId}
					filePath={selected[0]?.filePath ?? ""}
					onClose={() => setActivePanel(null)}
				/>
			)}

			{blockResult && (
				<section className="border-border/70 bg-card flex flex-col gap-2 rounded-xl border p-4">
					<h2 className="text-sm font-semibold">{m.admin_curation_results_title()}</h2>
					<CurationResultList results={blockResult} />
					<p className="text-muted-foreground text-xs">{m.admin_curation_audit_note()}</p>
				</section>
			)}

			{findingsView}
		</div>
	);
}
