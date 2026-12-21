import type { AdminUpdateInstallAllPreviewResponse } from "@reelvault/sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { m } from "@/paraglide/messages";
import { activeStreamsBlocking } from "@/utils/stream-block";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

/** A combined install waiting for its typed confirmation, with the force value its preview was made with. */
export interface PendingInstallAll {
	force: boolean;
	preview: AdminUpdateInstallAllPreviewResponse;
}

/**
 * The server and the web UI installed under one confirmation. A preview is refused while streams play: the admin
 * is warned, and confirming runs the preview again with `force`, which restarts the server anyway. Its token then
 * confirms the install, which is one preview and one confirmation of the same plan.
 */
export function useAdminInstallAll() {
	const queryClient = useQueryClient();
	const [pending, setPending] = useState<PendingInstallAll | null>(null);
	const [streamBlock, setStreamBlock] = useState<number | null>(null);

	const previewMutation = useMutation({
		mutationFn: async (force: boolean): Promise<PendingInstallAll> => ({
			force,
			preview: await reelvault.admin.settings.previewInstallAll({ force }),
		}),
		onSuccess: (next) => {
			setPending(next);
		},
		onError: (error, force) => {
			const activeStreams = activeStreamsBlocking(error);
			if (activeStreams !== null && !force) {
				setStreamBlock(activeStreams);

				return;
			}

			toastError(m.toast_update_install_failed(), error, m.toast_update_unexpected_error());
		},
	});

	const installMutation = useMutation({
		mutationFn: async ({ force, confirmToken }: { force: boolean; confirmToken: string }) =>
			await reelvault.admin.settings.installAll({ force, confirmToken }),
		onSuccess: async () => {
			setPending(null);
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.updateStatus() }),
				queryClient.invalidateQueries({ queryKey: adminKeys.updateHistoryAll() }),
			]);
			toast.success(m.toast_update_install_started());
		},
		onError: (error) => {
			setPending(null);
			const activeStreams = activeStreamsBlocking(error);
			if (activeStreams !== null) {
				setStreamBlock(activeStreams);

				return;
			}

			toastError(m.toast_update_install_failed(), error, m.toast_update_unexpected_error());
		},
	});

	return {
		pending,
		isPreviewing: previewMutation.isPending,
		isInstalling: installMutation.isPending,
		streamBlock,
		preview: (force = false) => {
			previewMutation.mutate(force);
		},
		/** Confirms the pending preview. The hook's `onError` reports a failure, so the caller only waits for the outcome. */
		install: async (confirmToken: string) => {
			if (pending === null) return;

			try {
				await installMutation.mutateAsync({ force: pending.force, confirmToken });
			} catch {
				// Reported by `onError` above.
			}
		},
		dismissPending: () => {
			setPending(null);
		},
		confirmStreamBlock: () => {
			setStreamBlock(null);
			previewMutation.mutate(true);
		},
		dismissStreamBlock: () => {
			setStreamBlock(null);
		},
	};
}
