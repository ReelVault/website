import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { Captions, FileText, Globe } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	type AdminSubtitleSort,
	useAdminDeleteSubtitle,
	useAdminSubtitleProviders,
	useAdminSubtitles,
	useBulkDeleteSubtitles,
} from "@/client/hooks/use-admin-subtitles";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { LazyRender } from "@/components/lazy-render";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSearch, AdminSection, AdminSelectAll, AdminSelectionBar, AdminStatCard } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { contentLanguageOptions } from "@/utils/locales";
import { SubtitleItemRow } from "./components/subtitle-item-row";
import { SubtitleProvidersSection } from "./components/subtitle-providers-section";

const TYPE_FILTERS = [
	{ value: "all", label: m.common_all(), icon: FileText },
	{ value: "embedded", label: m.admin_subtitles_embedded(), icon: Captions },
	{ value: "external", label: m.admin_subtitles_external(), icon: Globe },
] as const;

type SubtitleTypeFilter = (typeof TYPE_FILTERS)[number]["value"];

const SORT_OPTIONS: AdminSubtitleSort[] = ["added", "updated", "language", "title"];

const SORT_LABELS: Record<AdminSubtitleSort, () => string> = {
	added: () => m.admin_subtitles_sort_added(),
	updated: () => m.admin_subtitles_sort_updated(),
	language: () => m.admin_subtitles_sort_language(),
	title: () => m.admin_subtitles_sort_title(),
};

type SubtitleRow = NonNullable<ReturnType<typeof useAdminSubtitles>["data"]>["data"][number];

function SubtitleListContent({
	error,
	hasData,
	refetch,
	isLoading,
	subtitles,
	searchQuery,
	selectedIds,
	onView,
	onEdit,
	onDelete,
	onToggleSelect,
}: {
	error: Error | null;
	hasData: boolean;
	refetch: () => void;
	isLoading: boolean;
	subtitles: SubtitleRow[];
	searchQuery: string;
	selectedIds: ReadonlySet<string>;
	onView: (id: string) => void;
	onEdit: (id: string) => void;
	onDelete: (id: string) => void;
	onToggleSelect: (id: string) => void;
}) {
	if (error && !hasData) return <AppErrorState error={error} onRetry={refetch} />;

	if (isLoading) return <AppLoadingState />;

	if (subtitles.length === 0) {
		return (
			<AppEmptyState
				icon={FileText}
				title={m.admin_subtitles_none()}
				description={searchQuery ? m.admin_subtitles_no_matches() : m.admin_subtitles_appear_automatically()}
			/>
		);
	}

	return (
		<div className="flex flex-col gap-2">
			{subtitles.map((subtitle) => (
				<LazyRender key={subtitle.id} minHeight={60}>
					{() => (
						<SubtitleItemRow
							subtitle={subtitle}
							onView={onView}
							onEdit={onEdit}
							onDelete={onDelete}
							selected={selectedIds.has(subtitle.id)}
							onToggleSelect={onToggleSelect}
						/>
					)}
				</LazyRender>
			))}
		</div>
	);
}

function SubtitleFilters({
	type,
	typeTotals,
	language,
	sort,
	languageOptions,
	onType,
	onLanguage,
	onSort,
}: {
	type: SubtitleTypeFilter | undefined;
	typeTotals: Record<string, number>;
	language: string | undefined;
	sort: AdminSubtitleSort;
	languageOptions: ReturnType<typeof contentLanguageOptions>;
	onType: (value: SubtitleTypeFilter) => void;
	onLanguage: (value: string) => void;
	onSort: (value: AdminSubtitleSort) => void;
}) {
	return (
		<div className="flex flex-wrap items-center gap-1.5">
			{TYPE_FILTERS.map((filter) => (
				<button
					key={filter.value}
					type="button"
					onClick={() => onType(filter.value)}
					className={cn(
						"inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-[border-color,background-color,color,box-shadow] sm:min-h-0",
						(type ?? "all") === filter.value
							? "border-border bg-secondary text-foreground shadow-xs"
							: "border-border/40 bg-card/40 text-muted-foreground hover:bg-muted/40 hover:text-foreground",
					)}
				>
					<filter.icon className="size-3.5" />
					<span>{filter.label}</span>
					<span className="font-mono text-xs opacity-80">{m.admin_worker_filter_count({ count: typeTotals[filter.value] ?? 0 })}</span>
				</button>
			))}
			<Select value={language ?? ""} onValueChange={(value) => onLanguage(value ?? "")}>
				<SelectTrigger density="compact" className="w-44" aria-label={m.admin_subtitles_language_filter()}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectGroup>
						{languageOptions.map(([value, label]) => (
							<SelectItem key={value} value={value}>
								{label}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
			<Select value={sort} onValueChange={(value) => onSort(value ?? "added")}>
				<SelectTrigger density="compact" className="w-44" aria-label={m.admin_subtitles_sort_label()}>
					<SelectValue>{SORT_LABELS[sort]()}</SelectValue>
				</SelectTrigger>
				<SelectContent>
					<SelectGroup>
						{SORT_OPTIONS.map((option) => (
							<SelectItem key={option} value={option}>
								{SORT_LABELS[option]()}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
		</div>
	);
}

function SubtitleSelectionBar({
	count,
	deletePending,
	onClear,
	onDelete,
}: {
	count: number;
	deletePending: boolean;
	onClear: () => void;
	onDelete: () => void;
}) {
	return (
		<AdminSelectionBar
			countLabel={m.admin_subtitles_selected({ count })}
			clearLabel={m.admin_subtitles_clear_selection()}
			onClear={onClear}
		>
			<ConfirmAction
				trigger={
					<Button variant="destructive" size="sm" disabled={deletePending}>
						{m.admin_subtitles_delete_selected()}
					</Button>
				}
				title={m.admin_subtitles_delete_selected_title({ count })}
				description={m.admin_subtitles_delete_selected_description()}
				confirmLabel={m.admin_subtitles_delete_selected()}
				onConfirm={onDelete}
			/>
		</AdminSelectionBar>
	);
}

export default function AdminSubtitlesPage() {
	const languageOptions = contentLanguageOptions(m.admin_subtitles_any_language());
	const { page: urlPage = 1, type, language, q, sort: sortParam } = useSearch({ from: "/admin/subtitles/" });
	const navigate = useNavigate({ from: "/admin/subtitles/" });
	const page = urlPage;
	// The search input is local state; the debounced copy writes ?q= (replace,
	// via patchSearch below) and feeds the query, so typing does not run a
	// router transaction per keystroke. External URL changes resync the input.
	const urlQuery = q ?? "";
	const [searchQuery, setSearchQuery] = useState(urlQuery);
	const lastWrittenQuery = useRef(urlQuery);
	// Bumped by the resync effect in the same batch as setSearchQuery: the
	// commit carrying an external value primes the debounced copy with it,
	// so the results follow the URL immediately instead of trailing the
	// debounce.
	const [resyncPrimeKey, setResyncPrimeKey] = useState(0);
	// Set by the resync effect and consumed by the write-back effect below
	// in the same commit: that commit still renders the pre-resync input,
	// so its write-back must stand down instead of reverting the URL.
	const resyncPending = useRef(false);

	// Selection spans the pages shown while it lasts, like the admin media list,
	// but a search, type, language or sort change starts a new result set and
	// clears the picks, so a bulk delete never touches subtitles the current
	// view no longer shows.
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const clearSelection = () => setSelectedIds(new Set());

	useEffect(() => {
		if (urlQuery !== lastWrittenQuery.current) {
			lastWrittenQuery.current = urlQuery;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setSearchQuery(urlQuery);
			// An external ?q= change (back/forward, a pasted link) is a new
			// result set too, so the picks from the previous query go with it.
			setSelectedIds(new Set());
		}
	}, [urlQuery]);

	const debouncedSearch = useDebounce({ value: searchQuery, delay: 300, primeKey: resyncPrimeKey });
	const sort = sortParam ?? "added";
	// An external change of the type, language or sort (a pasted link,
	// back/forward) starts a new result set just like the handlers below, so
	// the picks are dropped when it moves. Page changes keep them; q has its
	// own resync above.
	const selectionViewKey = [type ?? "", language ?? "", sort].join("|");
	const previousSelectionViewKey = useRef(selectionViewKey);

	useEffect(() => {
		if (previousSelectionViewKey.current !== selectionViewKey) {
			previousSelectionViewKey.current = selectionViewKey;
			setSelectedIds(new Set());
		}
	}, [selectionViewKey]);

	const filters = { type, language, q: debouncedSearch.trim() || undefined };
	const { data, isLoading, error, refetch } = useAdminSubtitles(page, 50, filters, sort);
	const { data: embeddedData } = useAdminSubtitles(1, 1, { type: "embedded" });
	const { data: externalData } = useAdminSubtitles(1, 1, { type: "external" });
	const { data: providers } = useAdminSubtitleProviders();
	const deleteMutation = useAdminDeleteSubtitle();
	const bulkDeleteMutation = useBulkDeleteSubtitles();
	const subtitles = data?.data ?? [];
	const total = data?.total ?? 0;
	const totalPages = data?.totalPages ?? 1;
	const embeddedTotal = embeddedData?.total ?? 0;
	const externalTotal = externalData?.total ?? 0;
	const typeTotals: Record<string, number> = { all: total, embedded: embeddedTotal, external: externalTotal };

	const patchSearch = (patch: {
		page?: number;
		type?: "embedded" | "external";
		language?: string;
		q?: string;
		sort?: AdminSubtitleSort;
	}) => {
		detach(navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true }));
	};

	// Typing a new query starts a new result set, so the picks go with the old
	// one (the debounced URL write then carries the change; selection clearing
	// itself happens here, in the event, not in that effect).
	const handleSearchChange = (value: string) => {
		setSearchQuery(value);
		clearSelection();
	};

	const setType = (value: SubtitleTypeFilter) => {
		clearSelection();
		patchSearch({ type: value === "all" ? undefined : value, page: undefined });
	};

	const setLanguage = (value: string) => {
		clearSelection();
		patchSearch({ language: value || undefined, page: undefined });
	};

	// The default sort stays out of the URL, like the default type filter.
	const setSort = (value: AdminSubtitleSort) => {
		clearSelection();
		patchSearch({ sort: value === "added" ? undefined : value, page: undefined });
	};

	const setPage = (next: number) => {
		patchSearch({ page: next > 1 ? next : undefined });
	};

	// The settled text query writes ?q= once typing pauses (page reset included).
	useEffect(() => {
		if (resyncPending.current) {
			resyncPending.current = false;

			return;
		}

		// Only a settled debounced value may write: while it still trails the
		// input, writing it would revert an external URL change.
		if (debouncedSearch !== searchQuery) return;

		const next = debouncedSearch || undefined;
		if (next !== (urlQuery || undefined)) {
			lastWrittenQuery.current = next ?? "";
			detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true }));
		}
	}, [debouncedSearch, navigate, searchQuery, urlQuery]);

	// Detail and edit are full pages; the list keeps its filters in the address.
	const openDetails = (id: string) => {
		detach(navigate({ to: "/admin/subtitles/$id", params: { id } }));
	};
	const openEdit = (id: string) => {
		detach(navigate({ to: "/admin/subtitles/$id", params: { id }, search: { edit: true } }));
	};

	const toggleSelect = (id: string) => {
		setSelectedIds((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);

			return next;
		});
	};

	/** Selects every subtitle on the page, or clears them when they are all selected already. */
	const toggleAllOnPage = () => {
		const pageIds = subtitles.map((subtitle) => subtitle.id);
		setSelectedIds((current) => {
			const allSelected = pageIds.every((id) => current.has(id));
			const next = new Set(current);
			for (const id of pageIds) {
				if (allSelected) next.delete(id);
				else next.add(id);
			}

			return next;
		});
	};

	const allOnPageSelected = subtitles.length > 0 && subtitles.every((subtitle) => selectedIds.has(subtitle.id));
	const someOnPageSelected = subtitles.some((subtitle) => selectedIds.has(subtitle.id));

	const deleteSelected = async () => {
		try {
			await bulkDeleteMutation.mutateAsync([...selectedIds]);
			clearSelection();
		} catch {
			// Toast is handled by hook
		}
	};

	const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
	const handleDelete = (id: string) => setPendingDeleteId(id);
	const confirmDelete = async () => {
		if (pendingDeleteId === null) return;

		await deleteMutation.mutateAsync(pendingDeleteId);
		setSelectedIds((current) => {
			const next = new Set(current);
			next.delete(pendingDeleteId);

			return next;
		});
	};

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_nav_subtitles()}
				actions={
					<div className="flex flex-wrap items-center gap-2">
						<AdminSearch
							value={searchQuery}
							onChange={handleSearchChange}
							placeholder={m.admin_subtitles_search()}
							className="w-full sm:max-w-xs"
						/>
					</div>
				}
			/>

			<div className="grid gap-3 sm:grid-cols-3">
				<AdminStatCard label={m.common_all()} value={total} icon={FileText} tone="default" />
				<AdminStatCard label={m.admin_subtitles_embedded()} value={embeddedTotal} icon={Captions} tone="muted" />
				<AdminStatCard label={m.admin_subtitles_external()} value={externalTotal} icon={Globe} tone="muted" />
			</div>

			{providers && providers.length > 0 && <SubtitleProvidersSection providers={providers} />}

			<AdminSection title={m.admin_subtitles_indexed_section()} contentClassName="flex flex-col gap-3">
				<SubtitleFilters
					type={type}
					typeTotals={typeTotals}
					language={language}
					sort={sort}
					languageOptions={languageOptions}
					onType={setType}
					onLanguage={setLanguage}
					onSort={setSort}
				/>

				{subtitles.length > 0 && (
					<AdminSelectAll
						checked={allOnPageSelected}
						indeterminate={someOnPageSelected && !allOnPageSelected}
						onChange={() => toggleAllOnPage()}
						label={m.admin_subtitles_select_page()}
					/>
				)}
				<ConfirmAction
					open={pendingDeleteId !== null}
					onOpenChange={(open) => {
						if (!open) setPendingDeleteId(null);
					}}
					title={m.admin_subtitles_delete_one_title()}
					description={m.admin_subtitles_delete_one_description()}
					confirmLabel={m.common_delete()}
					onConfirm={confirmDelete}
				/>
				{selectedIds.size > 0 && (
					<SubtitleSelectionBar
						count={selectedIds.size}
						deletePending={bulkDeleteMutation.isPending}
						onClear={clearSelection}
						onDelete={() => detach(deleteSelected())}
					/>
				)}
				<SubtitleListContent
					error={error}
					hasData={data !== undefined}
					refetch={() => detach(refetch)}
					isLoading={isLoading}
					subtitles={subtitles}
					searchQuery={searchQuery}
					selectedIds={selectedIds}
					onView={openDetails}
					onEdit={openEdit}
					onDelete={handleDelete}
					onToggleSelect={toggleSelect}
				/>

				<SimplePagination variant="admin" currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={setPage} />
			</AdminSection>
		</div>
	);
}
