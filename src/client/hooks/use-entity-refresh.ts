import type { UseMutationOptions } from "@tanstack/react-query";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

interface UseEntityRefreshMutationOptions<TData, TError, TVariables> extends Omit<
	UseMutationOptions<TData, TError, TVariables>,
	"onSuccess" | "onError"
> {
	/**
	 * Keys to invalidate on success — a fixed list, or derived from the mutation
	 * variables when the narrowed scope depends on the refreshed entity's id.
	 */
	invalidationKeys: ReadonlyArray<readonly unknown[]> | ((variables: TVariables) => ReadonlyArray<readonly unknown[]>);
	successMessage: string;
	errorMessage: string;
	onSuccess?: UseMutationOptions<TData, TError, TVariables>["onSuccess"];
	onError?: UseMutationOptions<TData, TError, TVariables>["onError"];
}

export function useEntityRefreshMutation<TData, TError, TVariables>({
	invalidationKeys,
	successMessage,
	errorMessage,
	onSuccess: onSuccessCallback,
	onError: onErrorCallback,
	...mutationOptions
}: UseEntityRefreshMutationOptions<TData, TError, TVariables>) {
	const queryClient = useQueryClient();

	return useMutation({
		...mutationOptions,
		onSuccess: async (...args) => {
			const keys = typeof invalidationKeys === "function" ? invalidationKeys(args[1]) : invalidationKeys;
			await Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: key })));
			toast.success(successMessage);
			onSuccessCallback?.(...args);
		},
		onError: (...args) => {
			toastError(errorMessage, args[0]);
			onErrorCallback?.(...args);
		},
	});
}
