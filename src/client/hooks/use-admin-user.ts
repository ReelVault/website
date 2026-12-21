import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

export function useAdminUser(userId: string, options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: adminKeys.user(userId),
		enabled: (options?.enabled ?? true) && Boolean(userId),
		queryFn: () => reelvault.admin.users.get(userId),
		staleTime: 300_000,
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
		onSuccess: async (user) => {
			queryClient.setQueryData(adminKeys.user(userId), user);
			await queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });
		},
		onError: (error, variables) => toastError(variables.failureMessage, error),
	});

	return {
		user: query.data,
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
		updateUser: (body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null }, failureMessage: string) =>
			updateMutation.mutateAsync({ id: userId, body, failureMessage }),
		isUpdating: updateMutation.isPending,
	};
}

export function useAdminDeleteUser() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) => reelvault.admin.users.delete(id),
		onSuccess: async (_, id) => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });
			queryClient.removeQueries({ queryKey: adminKeys.user(id) });
			queryClient.removeQueries({ queryKey: adminKeys.userFull(id) });
			toast.success(m.toast_account_deleted());
		},
		onError: (err) => toastError(m.admin_users_failed_to_delete(), err),
	});
}
