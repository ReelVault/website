import { useNavigate, useSearch } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useRevokeUsersSessions } from "@/client/hooks/use-admin-user-sessions";
import { useAdminUsers } from "@/client/hooks/use-admin-users";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { BanUserDialog } from "./components/ban-user-dialog";
import { DeleteUserDialog } from "./components/delete-user-dialog";
import { UserFilterBar } from "./components/user-filter-bar";
import type { AdminUser } from "./components/user-item-parts";
import { UserTable } from "./components/user-table";
import { blockAccount, toggleAccountRole, unblockAccount } from "./user-account-actions";

export default function AdminUsersPage() {
	const { q, role, status, page: urlPage = 1 } = useSearch({ from: "/admin/users/" });
	const navigate = useNavigate({ from: "/admin/users/" });
	const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
	// Selection spans the pages shown while it lasts, but a search, role or
	// status change starts a new result set and clears the picks, so signing
	// out sessions never touches users the current view no longer shows.
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const clearSelection = () => setSelectedIds(new Set());
	const revokeSessions = useRevokeUsersSessions();
	// The search input is local state; the debounced copy writes ?q= (replace)
	// and feeds the query, so typing does not run a router transaction per
	// keystroke. Back/refresh restore everything from the URL.
	const search = q ?? "";
	const [inputSearch, setInputSearch] = useState(search);
	const lastWrittenSearch = useRef(search);
	// Bumped by the resync effect in the same batch as setInputSearch: the
	// commit carrying an external value primes the debounced copy with it,
	// so the results follow the URL immediately instead of trailing the
	// debounce.
	const [resyncPrimeKey, setResyncPrimeKey] = useState(0);
	// Set by the resync effect and consumed by the write-back effect below
	// in the same commit: that commit still renders the pre-resync input,
	// so its write-back must stand down instead of reverting the URL.
	const resyncPending = useRef(false);

	useEffect(() => {
		if (search !== lastWrittenSearch.current) {
			lastWrittenSearch.current = search;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setInputSearch(search);
			// An external ?q= change (back/forward, a pasted link) is a new
			// result set too, so the picks from the previous query go with it.
			setSelectedIds(new Set());
		}
	}, [search]);
	// Typing a new query starts a new result set, so the picks go with the old
	// one (the debounced URL write then carries the change; selection clearing
	// itself happens here, in the event, not in that effect).
	const handleSearchChange = (value: string) => {
		setInputSearch(value);
		clearSelection();
	};
	const setRole = (value: "admin" | "user" | undefined) => {
		clearSelection();
		detach(navigate({ search: (prev) => ({ ...prev, role: value, page: undefined }), replace: true }));
	};
	const setStatus = (value: "active" | "blocked" | undefined) => {
		clearSelection();
		detach(navigate({ search: (prev) => ({ ...prev, status: value, page: undefined }), replace: true }));
	};
	const debouncedSearch = useDebounce({ value: inputSearch, delay: 500, primeKey: resyncPrimeKey });

	useEffect(() => {
		if (resyncPending.current) {
			resyncPending.current = false;

			return;
		}

		// Only a settled debounced value may write: while it still trails the
		// input, writing it would revert an external URL change.
		if (debouncedSearch !== inputSearch) return;

		const next = debouncedSearch || undefined;
		if (next !== (search || undefined)) {
			lastWrittenSearch.current = next ?? "";
			detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true }));
		}
	}, [debouncedSearch, inputSearch, navigate, search]);
	const page = urlPage;
	// An external change of the role or status filter (a pasted link,
	// back/forward) starts a new result set just like the handlers above, so
	// the picks are dropped when it moves. Page changes keep them; q has its
	// own resync above.
	const selectionViewKey = `${role ?? ""}|${status ?? ""}`;
	const previousSelectionViewKey = useRef(selectionViewKey);

	useEffect(() => {
		if (previousSelectionViewKey.current !== selectionViewKey) {
			previousSelectionViewKey.current = selectionViewKey;
			setSelectedIds(new Set());
		}
	}, [selectionViewKey]);
	const { users, totalPages, hasData, isLoading, error, refetch, updateUser, deleteUser, updatingId } = useAdminUsers(
		{ search: debouncedSearch, role, status },
		page,
	);
	const showError = error !== null && !hasData;

	const toggleSelect = (id: string) => {
		setSelectedIds((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);

			return next;
		});
	};

	const toggleSelectAll = (ids: string[]) => {
		setSelectedIds((current) => {
			const allSelected = ids.every((id) => current.has(id));
			const next = new Set(current);
			for (const id of ids) {
				if (allSelected) next.delete(id);
				else next.add(id);
			}

			return next;
		});
	};

	const signOutSelected = async () => {
		await revokeSessions.mutateAsync([...selectedIds]);
		setSelectedIds(new Set());
	};

	const setPage = (next: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }), replace: true }));
	};

	const accountOf = (user: AdminUser) => ({ user, update: (body: Parameters<typeof updateUser>[1]) => updateUser(user.id, body) });

	const toggleBan = async (user: AdminUser) => {
		if (updatingId === user.id) return;

		if (user.banned) {
			await unblockAccount(accountOf(user));

			return;
		}

		setBanTarget(user);
	};

	const confirmBan = async (reason: string | null) => {
		const user = banTarget;
		if (!user || updatingId === user.id) return;

		if (await blockAccount(accountOf(user), reason)) setBanTarget(null);
	};

	const toggleRole = async (user: AdminUser) => {
		if (updatingId === user.id) return;

		await toggleAccountRole(accountOf(user));
	};

	const confirmDelete = async () => {
		const target = deleteTarget;
		if (!target || updatingId === target.id) return;

		// The delete hook reports success and failure itself; a failure keeps the dialog open.
		await deleteUser(target.id).then(
			() => {
				setDeleteTarget(null);
				setSelectedIds((prev) => {
					const next = new Set(prev);
					next.delete(target.id);

					return next;
				});
			},
			() => null,
		);
	};

	let listContent: ReactNode;
	if (isLoading) {
		listContent = <SkeletonList count={6} className="gap-3" itemClassName="h-20 rounded-lg" />;
	} else if (showError) {
		listContent = null;
	} else if (users.length === 0) {
		listContent = <AppEmptyState title={m.admin_users_none_found()} description={m.admin_users_change_search_hint()} />;
	} else {
		listContent = (
			<UserTable
				users={users}
				updatingId={updatingId}
				onToggleBan={toggleBan}
				onToggleRole={toggleRole}
				onDelete={(id, name) => Promise.resolve(setDeleteTarget({ id, name }))}
				onCopy={copyToClipboard}
				selectedIds={selectedIds}
				onToggleSelect={toggleSelect}
				onToggleSelectAll={toggleSelectAll}
			/>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader title={m.admin_nav_users()}>
				<UserFilterBar
					search={inputSearch}
					onSearchChange={handleSearchChange}
					role={role}
					onRoleChange={setRole}
					status={status}
					onStatusChange={setStatus}
				/>
			</AdminPageHeader>

			{showError && (
				<AppErrorState
					title={m.admin_users_failed_to_fetch_users()}
					description={m.admin_users_check_permissions()}
					error={error}
					onRetry={() => detach(() => refetch())}
				/>
			)}
			<AdminSection title={m.admin_users_list()}>
				{selectedIds.size > 0 && (
					<div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
						<span>{m.admin_users_selected({ count: selectedIds.size })}</span>
						<ConfirmAction
							trigger={
								<Button variant="destructive" size="sm" disabled={revokeSessions.isPending}>
									{m.admin_users_sign_out_selected()}
								</Button>
							}
							title={m.admin_users_sign_out_selected_title()}
							description={m.admin_users_sign_out_selected_description()}
							confirmLabel={m.admin_users_sign_out_selected()}
							onConfirm={() => detach(signOutSelected())}
						/>
					</div>
				)}
				{listContent}
				<SimplePagination variant="admin" currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={setPage} />
			</AdminSection>

			<DeleteUserDialog
				userName={deleteTarget?.name ?? null}
				isPending={updatingId === deleteTarget?.id}
				onOpenChange={(open) => {
					if (!open) setDeleteTarget(null);
				}}
				onConfirm={() => detach(confirmDelete)}
			/>
			<BanUserDialog
				userName={banTarget?.name ?? null}
				isPending={updatingId === banTarget?.id}
				onOpenChange={(open) => {
					if (!open) setBanTarget(null);
				}}
				onConfirm={(reason) => detach(() => confirmBan(reason))}
			/>
		</div>
	);
}
