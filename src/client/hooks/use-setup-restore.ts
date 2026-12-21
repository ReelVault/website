import { useMutation, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { localApi, type SetupRestorePreviewInput } from "../local-api";
import { viewerKeys } from "../utils/query-keys";

interface SetupRestoreArgs {
	body: SetupRestorePreviewInput;
	setupToken: string;
}

interface ConfirmSetupRestoreArgs extends SetupRestoreArgs {
	confirmToken: string;
}

/** Clean-install restore preview and confirmation through the server's setup routes. */
export function useSetupRestore() {
	const queryClient = useQueryClient();
	const previewMutation = useMutation({
		mutationFn: ({ body, setupToken }: SetupRestoreArgs) => localApi.previewSetupRestore(body, setupToken),
		onError: (error) => toastError(m.setup_restore_preview_failed(), error),
	});
	const confirmMutation = useMutation({
		mutationFn: ({ body, setupToken, confirmToken }: ConfirmSetupRestoreArgs) =>
			localApi.confirmSetupRestore({ ...body, confirmToken }, setupToken),
		onSuccess: async () => {
			// The confirmed restore restarts the server and clears the setup requirement.
			await queryClient.invalidateQueries({ queryKey: viewerKeys.setup() });
		},
		onError: (error) => toastError(m.setup_restore_failed(), error),
	});

	return {
		previewMutation,
		confirmMutation,
	};
}
