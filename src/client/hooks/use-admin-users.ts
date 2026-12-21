import type { AdminCreateUser } from "@reelvault/sdk";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { adminKeys, profileKeys } from "../utils/query-keys";
import { useAdminDeleteUser } from "./use-admin-user";

const ADMIN_USERS_PAGE_SIZE = 25;

/** What the user list is narrowed by; the search and the role and status choices all sit in the same query. */
export interface AdminUsersFilters {
	search: string;
	role?: "admin" | "user" | undefined;
	status?: "active" | "blocked" | undefined;
}

export const adminUsersQueryOptions = ({ search, role, status }: AdminUsersFilters, page = 1, limit = ADMIN_USERS_PAGE_SIZE) => ({
	queryKey: adminKeys.users(search, { page, limit, role, status }),
	placeholderData: keepPreviousData,
	queryFn: () => reelvault.admin.users.list({ q: search || undefined, role, status, page, limit }),
	staleTime: 120_000,
});

/**
 * The exact query the users page runs on its first render for a given URL
 * search (its debounced text starts at `q`), so the route loader can prefetch
 * the entry the page will read instead of an unfiltered default.
 */
export function adminUsersQueryOptionsFromSearch(search: {
	q?: string;
	page?: number;
	role?: "admin" | "user";
	status?: "active" | "blocked";
}) {
	return adminUsersQueryOptions({ search: search.q ?? "", role: search.role, status: search.status }, search.page ?? 1);
}

export function useAdminUsers(filters: AdminUsersFilters, page = 1, limit = ADMIN_USERS_PAGE_SIZE) {
	const queryClient = useQueryClient();
	const usersQuery = useQuery(adminUsersQueryOptions(filters, page, limit));
	const invalidateUsers = () => queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });

	const createMutation = useMutation({
		mutationFn: (body: AdminCreateUser) => reelvault.admin.users.create(body),
		onSuccess: invalidateUsers,
		onError: (error) => toastError(m.admin_users_failed_to_create(), error),
	});
	const updateMutation = useMutation({
		mutationFn: ({
			id,
			body,
		}: {
			id: string;
			body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null };
			failureMessage: string;
		}) => reelvault.admin.users.update(id, body),
		// Callers name the failed action (block, unblock, role) through `failureMessage`.
		onSuccess: async (_, { id }) => {
			await Promise.all([invalidateUsers(), queryClient.invalidateQueries({ queryKey: adminKeys.user(id) })]);
		},
		onError: (error, variables) => toastError(variables.failureMessage, error),
	});
	const deleteUserMutation = useAdminDeleteUser();

	return {
		users: usersQuery.data?.data ?? [],
		total: usersQuery.data?.total ?? 0,
		totalPages: usersQuery.data?.totalPages ?? 0,
		page: usersQuery.data?.page ?? page,
		hasData: usersQuery.data !== undefined,
		isLoading: usersQuery.isLoading,
		error: usersQuery.error,
		refetch: usersQuery.refetch,
		createUser: createMutation.mutateAsync,
		createError: createMutation.error,
		isCreating: createMutation.isPending,
		updateUser: (id: string, body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null }, failureMessage: string) =>
			updateMutation.mutateAsync({ id, body, failureMessage }),
		deleteUser: deleteUserMutation.mutateAsync,
		updatingId: updateMutation.isPending ? updateMutation.variables.id : undefined,
		deletingId: deleteUserMutation.isPending ? deleteUserMutation.variables : undefined,
	};
}

export function useAdminUserFull(userId?: string) {
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: adminKeys.userFull(userId),
		// Seed the plain-user and profiles caches from the composite so the detail
		// page and direct profile pages read the same rows instead of refetching them.
		queryFn: async () => {
			if (!userId) throw new Error("userId is required");

			// The old composite is gone: read the user row and its profiles as two calls in parallel.
			const [user, profiles] = await Promise.all([reelvault.admin.users.get(userId), reelvault.admin.users.listProfiles(userId)]);
			queryClient.setQueryData(adminKeys.user(userId), user);
			queryClient.setQueryData(profileKeys.adminUserProfiles(userId), profiles);

			return { user, profiles };
		},
		enabled: Boolean(userId),
		staleTime: 60_000,
	});
}
