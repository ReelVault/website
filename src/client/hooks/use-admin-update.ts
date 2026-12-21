import type { AdminUpdateStatus, AdminUpdateTarget, MaintenanceConfirmBody } from "@reelvault/sdk";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { m } from "@/paraglide/messages";
import { activeStreamsBlocking } from "@/utils/stream-block";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { adminKeys } from "../utils/query-keys";

/**
 * Human-readable labels for the states of a running update install job. Shared
 * by the updates page and the dashboard update card so the two stay in sync.
 */
export const UPDATE_JOB_STATE_LABELS: Record<string, () => string> = {
	downloading: m.admin_updates_job_downloading,
	verifying: m.admin_updates_job_verifying,
	extracting: m.admin_updates_job_extracting,
	swapping: m.admin_updates_job_swapping,
	restarting: m.admin_updates_job_restarting,
};

const UPDATE_HISTORY_PAGE_SIZE = 10;

/** A server install or rollback that the server held back because streams are playing, waiting for the admin to confirm. */
export interface UpdateStreamBlock {
	action: "install" | "rollback";
	target: AdminUpdateTarget;
	activeStreams: number;
	confirmToken?: string;
}

/** An install or rollback must carry the token from its own reviewed preview. */
export type ConfirmedUpdateOptions = { force?: boolean } & Partial<MaintenanceConfirmBody>;

/**
 * Installs and rollbacks, newest first. Polls only while a run is still marked
 * as running: a server run closes once the restarted server reports it.
 */
export function useAdminUpdateHistory(page: number) {
	return useQuery({
		queryKey: adminKeys.updateHistory(page, UPDATE_HISTORY_PAGE_SIZE),
		queryFn: () => reelvault.admin.settings.listUpdateHistory({ page, limit: UPDATE_HISTORY_PAGE_SIZE }),
		placeholderData: keepPreviousData,
		// Back off while the (restarting) server is unreachable instead of
		// hammering it every 2 s; the first success after it returns is
		// picked up within 30 s even if the socket stayed dead. A failed
		// cycle settles at fetchFailureCount 2 under the global single
		// retry (per-attempt counts reset each cycle), so 2 means "the
		// last completed cycle failed".
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 2) return 30_000;
			return query.state.data?.data.some((entry) => entry.status === "running") ? 2_000 : false;
		},
		refetchIntervalInBackground: false,
		staleTime: 30_000,
	});
}

/**
 * Version + update status of the server and web UI. While an install job is
 * running the query polls every 2 s; the server disappears during the restart,
 * so the refetch failures in that window are expected and the UI shows the
 * "restarting" state instead.
 */
export function useAdminUpdate() {
	const queryClient = useQueryClient();
	const [streamBlock, setStreamBlock] = useState<UpdateStreamBlock | null>(null);

	const statusQuery = useQuery<AdminUpdateStatus>({
		queryKey: adminKeys.updateStatus(),
		queryFn: () => reelvault.admin.settings.getUpdateStatus(),
		staleTime: 60_000,
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 2) return 30_000;
			return query.state.data?.job ? 2_000 : false;
		},
		refetchIntervalInBackground: false,
	});

	const invalidate = async () => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: adminKeys.updateStatus() }),
			queryClient.invalidateQueries({ queryKey: adminKeys.updateHistoryAll() }),
		]);
	};

	const checkNowMutation = useMutation({
		mutationFn: async () => {
			return await reelvault.admin.settings.checkForUpdates();
		},
		onSuccess: (data) => {
			queryClient.setQueryData(adminKeys.updateStatus(), data);
			// The route answers 200 even when GitHub refused both checks; the
			// per-source error code is what tells the admin the result is stale.
			const failedCode = data.serverLastErrorCode ?? data.webLastErrorCode;
			if (failedCode) {
				toastError(m.toast_update_check_failed(), { code: failedCode }, m.toast_update_unexpected_error());

				return;
			}

			toast.success(m.toast_update_check_completed());
		},
		onError: (error) => {
			toastError(m.toast_update_check_failed(), error, m.toast_update_unexpected_error());
		},
	});

	const previewInstallMutation = useMutation({
		mutationFn: async ({ target, force }: { target: AdminUpdateTarget; force?: boolean }) =>
			await reelvault.admin.settings.previewUpdateInstall(target, { force }),
		onError: (error) => {
			toastError(m.toast_update_install_failed(), error, m.toast_update_unexpected_error());
		},
	});

	const previewRollbackMutation = useMutation({
		mutationFn: async ({ target, force }: { target: AdminUpdateTarget; force?: boolean }) =>
			await reelvault.admin.settings.previewUpdateRollback(target, { force }),
		onError: (error) => {
			toastError(m.toast_update_rollback_failed(), error, m.toast_update_unexpected_error());
		},
	});

	// A server restart ends the streams playing, so the server holds an install back while any play.
	// The warning offers to run it anyway (`force`); any other error is reported as before.
	const installMutation = useMutation({
		mutationFn: async ({ target, force, confirmToken }: { target: AdminUpdateTarget } & ConfirmedUpdateOptions) => {
			return await reelvault.admin.settings.installUpdate(target, { force, confirmToken });
		},
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_update_install_started());
		},
		onError: (error, { target, force, confirmToken }) => {
			const activeStreams = activeStreamsBlocking(error);
			if (activeStreams !== null && force !== true) {
				setStreamBlock({ action: "install", target, activeStreams, ...(confirmToken ? { confirmToken } : {}) });

				return;
			}

			toastError(m.toast_update_install_failed(), error, m.toast_update_unexpected_error());
		},
	});

	const cancelMutation = useMutation({
		mutationFn: async (target: AdminUpdateTarget) => {
			return await reelvault.admin.settings.cancelUpdate(target);
		},
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_update_cancel_requested());
		},
		onError: (error) => {
			toastError(m.toast_update_cancel_failed(), error, m.toast_update_unexpected_error());
		},
	});

	const rollbackMutation = useMutation({
		mutationFn: async ({ target, force, confirmToken }: { target: AdminUpdateTarget } & ConfirmedUpdateOptions) => {
			return await reelvault.admin.settings.rollbackUpdate(target, { force, confirmToken });
		},
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_update_rollback_started());
		},
		onError: (error, { target, force, confirmToken }) => {
			const activeStreams = activeStreamsBlocking(error);
			if (activeStreams !== null && force !== true) {
				setStreamBlock({ action: "rollback", target, activeStreams, ...(confirmToken ? { confirmToken } : {}) });

				return;
			}

			toastError(m.toast_update_rollback_failed(), error, m.toast_update_unexpected_error());
		},
	});

	/** Runs the held-back install or rollback again with `force`, once the admin has confirmed the warning. */
	const confirmStreamBlock = () => {
		const block = streamBlock;
		setStreamBlock(null);
		if (!block) return;

		if (block.action === "install") {
			installMutation.mutate({ target: block.target, force: true, ...(block.confirmToken ? { confirmToken: block.confirmToken } : {}) });
		} else {
			rollbackMutation.mutate({ target: block.target, force: true, ...(block.confirmToken ? { confirmToken: block.confirmToken } : {}) });
		}
	};

	return {
		status: statusQuery.data,
		statusQuery,
		checkNow: checkNowMutation.mutateAsync,
		isChecking: checkNowMutation.isPending,
		previewInstall: (target: AdminUpdateTarget, force = false) => previewInstallMutation.mutateAsync({ target, force }),
		isPreviewingInstall: previewInstallMutation.isPending,
		previewRollback: (target: AdminUpdateTarget, force = false) => previewRollbackMutation.mutateAsync({ target, force }),
		isPreviewingRollback: previewRollbackMutation.isPending,
		install: (target: AdminUpdateTarget, options: ConfirmedUpdateOptions = {}) => installMutation.mutateAsync({ target, ...options }),
		isInstalling: installMutation.isPending,
		rollback: (target: AdminUpdateTarget, options: ConfirmedUpdateOptions = {}) => rollbackMutation.mutateAsync({ target, ...options }),
		isRollingBack: rollbackMutation.isPending,
		cancel: cancelMutation.mutateAsync,
		isCancelling: cancelMutation.isPending,
		streamBlock,
		confirmStreamBlock,
		dismissStreamBlock: () => setStreamBlock(null),
	};
}
