import type { CreateApiKeyRequest, UpdateApiKeyRequest } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

export function useAdminApiKeys() {
	const queryClient = useQueryClient();

	const apiKeysQuery = useQuery({
		queryKey: adminKeys.apiKeys(),
		queryFn: () => reelvault.admin.apiKeys.list(),
		staleTime: 30_000,
	});

	const createMutation = useMutation({
		mutationFn: (input: CreateApiKeyRequest) => reelvault.admin.apiKeys.create(input),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys() });
		},
		onError: (error) => toastError(m.admin_api_keys_failed_to_create(), error),
	});

	const revokeMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.apiKeys.delete(id),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys() });
			toast.success(m.admin_api_keys_revoked());
		},
		onError: (error) => toastError(m.admin_api_keys_failed_to_revoke(), error),
	});

	const updateMutation = useMutation({
		mutationFn: ({ id, body }: { id: string; body: UpdateApiKeyRequest }) => reelvault.admin.apiKeys.update(id, body),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys() });
			toast.success(m.admin_api_keys_updated());
		},
		onError: (error) => toastError(m.admin_api_keys_failed_to_update(), error),
	});

	/** Replaces the secret; the caller shows the returned key once, because the old one stops working now. */
	const rotateMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.apiKeys.rotateApiKey(id),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys() });
		},
		onError: (error) => toastError(m.admin_api_keys_failed_to_rotate(), error),
	});

	return { apiKeysQuery, createMutation, revokeMutation, updateMutation, rotateMutation };
}
