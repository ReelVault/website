import type { CurationFinding, CurationItemResult } from "@reelvault/sdk/client";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { EyeOff, FileQuestion, Lock, LockOpen, RotateCcw, ScanSearch, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buildBlockBody, buildIgnoreBody, findingKey, selectedPaths } from "@/client/curation-payloads";
import { useCurationBlock, useCurationFindings, useCurationIgnore, useCurationRuns } from "@/client/hooks/use-admin-curation";
import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDebounce } from "@/hooks/use-debounce";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSelectionBar } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import type { CurationPageSearch } from "@/types/search-params";
import { CurationFilterBar } from "./components/curation-filter-bar";
import { CurationFindingsList } from "./components/curation-findings-list";
import { CurationImportPanel } from "./components/curation-import-panel";
import { CurationMatchPanel } from "./components/curation-match-panel";
import { CurationResultList } from "./components/curation-result-list";

type CurationRuns = ReturnType<typeof useCurationRuns>;
type CurationFindingsState = ReturnType<typeof useCurationFindings>;

function buildCurationFilters(search: CurationPageSearch, debouncedQ: string): CurationPageSearch {
	return {
		...(search.libraryId === undefined ? {} : { libraryId: search.libraryId }),
		...(search.status === undefined ? {} : { status: search.status }),
		...(search.source === undefined ? {} : { source: search.source }),
		...(search.reason === undefined ? {} : { reason: search.reason }),
		...(search.blocked === undefined ? {} : { blocked: search.blocked }),
		...(debouncedQ === "" ? {} : { q: debouncedQ }),
		...(search.page === undefined ? {} : { page: search.page }),
	};
}

function resolveSelectionInfo(selected: CurationFinding[]) {
	const selectionLibraries = [...new Set(selected.map((item) => item.libraryId))];
	const selectionLibraryId = selectionLibraries[0] ?? "";
	const mixedLibraries = selectionLibraries.length > 1;
	const selectionSources = [...new Set(selected.map((item) => item.source))];
	const selectionSource = selectionSources.length === 1 ? selectionSources[0] : undefined;

	return {
		selectionLibraryId,
		mixedLibraries,
		selectionSource,
		// Match, import and block act on files a scan could not ingest; ignore acts on one source at a time.
		canActOnSelection: selected.length > 0 && !mixedLibraries && selectionSource === "scan",
		canIgnoreSelection: selected.length > 0 && !mixedLibraries && selectionSource !== undefined,
	};
}

function toggleFindingIn(current: CurationFinding[], finding: CurationFinding): CurationFinding[] {
	return current.some((item) => findingKey(item) === findingKey(finding))
		? current.filter((item) => findingKey(item) !== findingKey(finding))
		: [...current, finding];
}

function toggleAllFindings(current: CurationFinding[], pageItems: CurationFinding[], selected: CurationFinding[]): CurationFinding[] {
	const allSelected = pageItems.length > 0 && pageItems.every((item) => selected.some((chosen) => findingKey(chosen) === findingKey(item)));
	if (allSelected) {
		const keys = new Set(pageItems.map((item) => findingKey(item)));

		return current.filter((item) => !keys.has(findingKey(item)));
	}

	return [...current, ...pageItems.filter((item) => !current.some((chosen) => findingKey(chosen) === findingKey(item)))];
}

function CurationHeaderActions({ runs, decodeCheckLibraryIds }: { runs: CurationRuns; decodeCheckLibraryIds: string[] }) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button type="button" variant="outline" size="sm" disabled={runs.isRunning} onClick={() => runs.auditMutation.mutate()}>
				<ScanSearch className="size-3.5" aria-hidden="true" />
				{m.admin_curation_run_audit()}
			</Button>
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={runs.isRunning || decodeCheckLibraryIds.length === 0}
				onClick={() => runs.decodeCheckMutation.mutate(decodeCheckLibraryIds)}
			>
				<ScanSearch className="size-3.5" aria-hidden="true" />
				{m.admin_curation_run_decode_check()}
			</Button>
			{runs.isRunning && (
				<span className="text-muted-foreground text-xs">
					{m.admin_curation_run_progress({ percent: Math.round(runs.progressPercent ?? 0) })}
				</span>
			)}
		</div>
	);
}

function CurationSelectionBar({
	selectedCount,
	canActOnSelection,
	canIgnoreSelection,
	ignorePending,
	mixedLibraries,
	selectionSource,
	onClear,
	onTogglePanel,
	onBlock,
	onIgnore,
}: {
	selectedCount: number;
	canActOnSelection: boolean;
	canIgnoreSelection: boolean;
	ignorePending: boolean;
	mixedLibraries: boolean;
	selectionSource: string | undefined;
	onClear: () => void;
	onTogglePanel: (panel: "match" | "import") => void;
	onBlock: (blocked: boolean) => void;
	onIgnore: (ignored: boolean) => void;
}) {
	return (
		<AdminSelectionBar
			countLabel={m.admin_curation_selected_count({ count: selectedCount })}
			clearLabel={m.admin_curation_clear_selection()}
			onClear={onClear}
			showClear={selectedCount > 0}
		>
			<Button type="button" size="sm" variant="outline" disabled={!canActOnSelection} onClick={() => onTogglePanel("match")}>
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
				description={m.admin_curation_block_confirm_description({ count: selectedCount })}
				confirmLabel={m.admin_curation_block()}
				onConfirm={() => onBlock(true)}
			/>
			<ConfirmAction
				trigger={
					<Button type="button" size="sm" variant="outline" disabled={!canActOnSelection}>
						<LockOpen className="size-3.5" aria-hidden="true" />
						{m.admin_curation_unblock()}
					</Button>
				}
				title={m.admin_curation_unblock_confirm_title()}
				description={m.admin_curation_unblock_confirm_description({ count: selectedCount })}
				confirmLabel={m.admin_curation_unblock()}
				onConfirm={() => onBlock(false)}
			/>
			<Button type="button" size="sm" variant="outline" disabled={!canIgnoreSelection || ignorePending} onClick={() => onIgnore(true)}>
				<EyeOff className="size-3.5" aria-hidden="true" />
				{m.admin_curation_ignore()}
			</Button>
			<Button type="button" size="sm" variant="outline" disabled={!canIgnoreSelection || ignorePending} onClick={() => onIgnore(false)}>
				<RotateCcw className="size-3.5" aria-hidden="true" />
				{m.admin_curation_restore()}
			</Button>
			<Button type="button" size="sm" variant="outline" onClick={() => onTogglePanel("import")}>
				<Upload className="size-3.5" aria-hidden="true" />
				{m.admin_curation_import()}
			</Button>
			{mixedLibraries && <p className="text-warning text-xs">{m.admin_curation_mixed_libraries()}</p>}
			{!mixedLibraries && selectedCount > 0 && selectionSource !== "scan" && (
				<p className="text-muted-foreground text-xs">{m.admin_curation_scan_only_actions()}</p>
			)}
		</AdminSelectionBar>
	);
}

function CurationFindingsView({
	isLoading,
	isError,
	hasData,
	error,
	items,
	selected,
	page,
	totalPages,
	onToggle,
	onToggleAll,
	onPageChange,
	onRetry,
}: {
	isLoading: boolean;
	isError: boolean;
	hasData: boolean;
	error: CurationFindingsState["error"];
	items: CurationFinding[];
	selected: Set<string>;
	page: number;
	totalPages: number;
	onToggle: (finding: CurationFinding) => void;
	onToggleAll: () => void;
	onPageChange: (page: number) => void;
	onRetry: () => void;
}) {
	if (isLoading) return <AppLoadingState />;
	if (isError && !hasData) return <AppErrorState error={error} onRetry={onRetry} />;
	if (items.length === 0) {
		return <AppEmptyState icon={FileQuestion} title={m.admin_curation_empty()} description={m.admin_curation_empty_description()} />;
	}

	return (
		<>
			<CurationFindingsList items={items} selected={selected} onToggle={onToggle} onToggleAll={onToggleAll} />
			<SimplePagination currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={onPageChange} />
		</>
	);
}

/** The report is server-paged; selection is the only list state kept in the browser. */
export default function CurationPage() {
	const search = useSearch({ from: "/admin/curation" });
	const navigate = useNavigate({ from: "/admin/curation" });
	// The search input is local state; the debounced copy writes ?q= (replace)
	// and feeds the query, so typing does not run a router transaction per
	// keystroke. External URL changes resync the input.
	const urlQ = search.q ?? "";
	const [inputQ, setInputQ] = useState(urlQ);
	const lastWrittenQ = useRef(urlQ);
	// Bumped by the resync effect in the same batch as setInputQ: the commit
	// carrying an external value primes the debounced copy with it, so the
	// results follow the URL immediately instead of trailing the debounce.
	const [resyncPrimeKey, setResyncPrimeKey] = useState(0);
	// Set by the resync effect and consumed by the write-back effect below
	// in the same commit: that commit still renders the pre-resync input,
	// so its write-back must stand down instead of reverting the URL.
	const resyncPending = useRef(false);

	// Selection spans the pages shown while it lasts, but a search or filter
	// change starts a new result set and clears the picks, so a bulk action
	// never touches findings the current view no longer shows. The open
	// match/import panel belongs to the selection it was opened for, so it
	// closes with it.
	const [selected, setSelected] = useState<CurationFinding[]>([]);
	const [activePanel, setActivePanel] = useState<"match" | "import" | null>(null);
	const clearSelection = () => {
		setSelected([]);
		setActivePanel(null);
	};

	useEffect(() => {
		if (urlQ !== lastWrittenQ.current) {
			lastWrittenQ.current = urlQ;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setInputQ(urlQ);
			// An external ?q= change (back/forward, a pasted link) is a new
			// result set too, so the picks from the previous query go with it.
			setSelected([]);
			setActivePanel(null);
		}
	}, [urlQ]);

	// An external change of the library, status, source, reason or blocked
	// filter (a pasted link, back/forward) starts a new result set just like
	// the handlers below, so the picks are dropped when it moves. Page
	// changes keep them; q has its own resync above.
	const selectionViewKey = [
		search.libraryId ?? "",
		search.status ?? "",
		search.source ?? "",
		search.reason ?? "",
		search.blocked === undefined ? "" : String(search.blocked),
	].join("|");
	const previousSelectionViewKey = useRef(selectionViewKey);

	useEffect(() => {
		if (previousSelectionViewKey.current !== selectionViewKey) {
			previousSelectionViewKey.current = selectionViewKey;
			setSelected([]);
			setActivePanel(null);
		}
	}, [selectionViewKey]);

	const debouncedQ = useDebounce({ value: inputQ, delay: 400, primeKey: resyncPrimeKey });
	const filters = buildCurationFilters(search, debouncedQ);
	const { data, isLoading, isError, error, refetch } = useCurationFindings(filters);
	const { libraries } = useAdminLibraries();
	const { blockMutation } = useCurationBlock();
	const { ignoreMutation } = useCurationIgnore();
	const runs = useCurationRuns();

	const [blockResult, setBlockResult] = useState<CurationItemResult[] | null>(null);

	usePageTitle(m.admin_curation_title());

	const items = data?.data ?? [];
	const totalPages = data?.totalPages ?? 1;
	const { selectionLibraryId, mixedLibraries, selectionSource, canActOnSelection, canIgnoreSelection } = resolveSelectionInfo(selected);
	const decodeCheckLibraryIds = search.libraryId === undefined ? libraries.map((library) => library.id) : [search.libraryId];

	const updateFilters = (patch: Partial<CurationPageSearch>) => {
		detach(navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }), replace: true }));
	};
	// The settled text query writes ?q= once typing pauses (page reset included);
	// discrete selects above keep navigating immediately via updateFilters.
	useEffect(() => {
		if (resyncPending.current) {
			resyncPending.current = false;

			return;
		}

		// Only a settled debounced value may write: while it still trails the
		// input, writing it would revert an external URL change.
		if (debouncedQ !== inputQ) return;

		const next = debouncedQ || undefined;
		if (next !== (urlQ || undefined)) {
			lastWrittenQ.current = next ?? "";
			detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true }));
		}
	}, [debouncedQ, inputQ, navigate, urlQ]);
	// Any filter change starts a new result set, so the picks go with the old
	// one — for the text query that happens here, in the event, before the
	// debounce trails the input.
	const handleFilterChange = (patch: Partial<CurationPageSearch>) => {
		clearSelection();
		if ("q" in patch) {
			setInputQ(patch.q ?? "");
		} else {
			updateFilters(patch);
		}
	};
	const changePage = (page: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }) }));
	};
	const toggleFinding = (finding: CurationFinding) => {
		setSelected((current) => toggleFindingIn(current, finding));
	};
	const toggleAllOnPage = () => {
		setSelected((current) => toggleAllFindings(current, data?.data ?? [], selected));
	};
	const applyBlock = async (blocked: boolean) => {
		const response = await blockMutation.mutateAsync(buildBlockBody(selectionLibraryId, selectedPaths(selected), blocked, false));
		setBlockResult(response.results);
		setSelected([]);
	};
	const applyIgnore = async (ignored: boolean) => {
		if (selectionSource === undefined) return;
		const response = await ignoreMutation.mutateAsync(
			buildIgnoreBody(selectionLibraryId, selectionSource, selectedPaths(selected), ignored),
		);
		setBlockResult(response.results);
		setSelected([]);
	};

	const togglePanel = (panel: "match" | "import") => {
		setActivePanel((current) => (current === panel ? null : panel));
	};

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_curation_title()}
				actions={<CurationHeaderActions runs={runs} decodeCheckLibraryIds={decodeCheckLibraryIds} />}
			/>

			<CurationFilterBar
				filters={{ ...search, q: inputQ }}
				libraries={libraries}
				onChange={handleFilterChange}
				onReset={() => {
					clearSelection();
					detach(navigate({ search: {}, replace: true }));
				}}
			/>

			<CurationSelectionBar
				selectedCount={selected.length}
				canActOnSelection={canActOnSelection}
				canIgnoreSelection={canIgnoreSelection}
				ignorePending={ignoreMutation.isPending}
				mixedLibraries={mixedLibraries}
				selectionSource={selectionSource}
				onClear={clearSelection}
				onTogglePanel={togglePanel}
				onBlock={(blocked) => detach(applyBlock(blocked))}
				onIgnore={(ignored) => detach(applyIgnore(ignored))}
			/>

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
				<Card variant="subtle" padding="none">
					<section className="flex flex-col gap-2 p-4">
						<h2 className="text-sm font-semibold">{m.admin_curation_results_title()}</h2>
						<CurationResultList results={blockResult} />
						<p className="text-muted-foreground text-xs">{m.admin_curation_audit_note()}</p>
					</section>
				</Card>
			)}

			<CurationFindingsView
				isLoading={isLoading}
				isError={isError}
				hasData={data !== undefined}
				error={error}
				items={items}
				selected={new Set(selected.map((item) => findingKey(item)))}
				page={search.page ?? 1}
				totalPages={totalPages}
				onToggle={toggleFinding}
				onToggleAll={toggleAllOnPage}
				onPageChange={changePage}
				onRetry={() => detach(refetch())}
			/>
		</div>
	);
}
