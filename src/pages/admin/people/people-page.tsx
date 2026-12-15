import { useNavigate, useSearch } from "@tanstack/react-router";
import { Users } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useAdminPeople } from "@/client/hooks/use-admin-people";
import { useBulkRefreshPeople, useRefreshPerson, useRefreshPersonImage } from "@/client/hooks/use-person-data";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSearch, AdminSection, AdminSelectAll, AdminSelectionBar } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { PersonCard } from "./components/person-card";

export default function AdminPeoplePage() {
	const { q, page: urlPage = 1 } = useSearch({ from: "/admin/people" });
	const navigate = useNavigate({ from: "/admin/people" });
	// Selection spans the pages shown while it lasts, like the admin media list,
	// but a new search query starts a new result set: picks from the previous
	// one are cleared so a bulk refresh never touches people the current
	// query no longer shows.
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
	const clearSelection = () => setSelectedIds(new Set());

	// The search input is local state; the debounced copy writes ?q= (replace)
	// and feeds the query, so typing does not run a router transaction per
	// keystroke. Back/refresh restore everything from the URL; an external
	// change is a new result set too, so it drops the picks with it.
	const searchQuery = q ?? "";
	const {
		debouncedValue: debouncedSearch,
		inputValue: inputSearch,
		setInputValue: setInputSearch,
	} = useDebouncedSearchParam({
		debouncedUrlWrite: true,
		delay: 400,
		onChange: (next) => detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true })),
		onExternalChange: clearSelection,
		value: searchQuery,
	});
	const page = urlPage;
	const { people, totalPages, hasData, isLoading, error, refetch } = useAdminPeople(debouncedSearch, page, 48);
	const refreshPersonMutation = useRefreshPerson();
	const refreshPersonImageMutation = useRefreshPersonImage();
	const bulkRefreshPeople = useBulkRefreshPeople();

	const toggleSelect = (id: string) => {
		setSelectedIds((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);

			return next;
		});
	};

	/** Selects every person on the page, or clears them when they are all selected already. */
	const toggleAllOnPage = () => {
		const pageIds = people.map((person) => person.id);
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

	const refreshSelectedPeople = async () => {
		try {
			await bulkRefreshPeople.mutateAsync([...selectedIds]);
			clearSelection();
		} catch {
			// Toast is handled by hook
		}
	};

	const setPage = (next: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }), replace: true }));
	};

	const handleRetry = () => {
		detach(refetch());
	};

	// Typing a new query starts a new result set, so the picks go with the old
	// one (the debounced URL write then carries the change; selection clearing
	// itself happens here, in the event, not in that effect).
	const handleSearchChange = (value: string) => {
		setInputSearch(value);
		clearSelection();
	};

	let peopleContent: ReactNode;
	if (error && !hasData) {
		peopleContent = <AppErrorState error={error} onRetry={handleRetry} />;
	} else if (people.length === 0 && !isLoading) {
		peopleContent = (
			<AppEmptyState
				icon={Users}
				title={m.admin_people_no_people()}
				description={searchQuery ? m.admin_people_no_matches() : m.admin_people_appear_automatically()}
			/>
		);
	} else {
		const allOnPageSelected = people.length > 0 && people.every((person) => selectedIds.has(person.id));
		const someOnPageSelected = people.some((person) => selectedIds.has(person.id));
		peopleContent = (
			<div className="flex flex-col gap-6">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<AdminSelectAll
						checked={allOnPageSelected}
						indeterminate={someOnPageSelected && !allOnPageSelected}
						onChange={() => toggleAllOnPage()}
						label={m.admin_people_select_all()}
					/>
					{selectedIds.size > 0 && (
						<AdminSelectionBar
							countLabel={m.admin_people_selected_count({ count: selectedIds.size })}
							clearLabel={m.admin_people_clear_selection()}
							onClear={clearSelection}
						>
							<Button size="sm" variant="outline" disabled={bulkRefreshPeople.isPending} onClick={() => detach(refreshSelectedPeople())}>
								{m.admin_people_refresh_selected()}
							</Button>
						</AdminSelectionBar>
					)}
				</div>
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
					{people.map((person) => (
						<LazyRender key={person.id} minHeight={260}>
							{() => (
								<PersonCard
									person={person}
									selected={selectedIds.has(person.id)}
									onToggleSelect={toggleSelect}
									onRefresh={(id) => refreshPersonMutation.mutate(id)}
									onRefreshImage={(id) => refreshPersonImageMutation.mutate(id)}
								/>
							)}
						</LazyRender>
					))}
				</div>

				<SimplePagination variant="admin" currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={setPage} />
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_nav_people()}
				actions={
					<AdminSearch
						value={inputSearch}
						onChange={handleSearchChange}
						placeholder={m.admin_people_search()}
						className="w-full sm:max-w-xs"
					/>
				}
			/>

			<AdminSection>{peopleContent}</AdminSection>
		</div>
	);
}
