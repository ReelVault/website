import type { WorkerOperation } from "@reelvault/sdk";
import { useSyncExternalStore } from "react";

import { m } from "@/paraglide/messages";
import { formatFullDateTime } from "@/utils/format-utils";

export interface WorkerTotals {
	waiting: number;
	active: number;
	completed: number;
	failed: number;
}

export const WORKER_ITEMS_PAGE_SIZE = 25;

let statusLabels: Record<WorkerOperation["status"], string> | undefined;

/** Built on first use so importing this module runs no `m.*` calls; the result is frozen per document. */
export function getWorkerStatusLabels(): Record<WorkerOperation["status"], string> {
	statusLabels ??= {
		pending: m.admin_workers_queued(),
		running: m.worker_status_in_progress(),
		completed: m.admin_worker_finished_word(),
		failed: m.common_error(),
		cancelled: m.admin_workers_status_cancelled_word(),
	};

	return statusLabels;
}

export function formatDate(date: string | undefined) {
	return date ? formatFullDateTime(date) : "—";
}

export function formatMsDuration(ms: number): string {
	if (ms < 1000) return `${ms}ms`;

	const totalSeconds = Math.floor(ms / 1000);
	const days = Math.floor(totalSeconds / 86400);
	const hours = Math.floor((totalSeconds % 86400) / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;

	if (days > 0) {
		return `${days}d ${hours}h ${minutes}m`;
	}

	if (hours > 0) {
		return `${hours}h ${minutes}m ${seconds}s`;
	}

	if (minutes > 0) {
		return `${minutes}m ${seconds}s`;
	}

	return `${seconds}s`;
}

export function getWorkerMeta(workerId: string): { title: string } {
	switch (workerId) {
		case "library-scan":
			return { title: m.admin_workers_operation_type_scan_library() };
		case "media-files-refresh-all":
			return { title: m.admin_worker_refreshing_ffprobe() };
		case "media-file-technical-refresh":
			return { title: m.admin_workers_operation_type_tech_analysis() };
		case "media-file-analysis":
			return { title: m.admin_worker_deep_stream_analysis() };
		case "media-file-ingest":
			return { title: m.admin_workers_operation_type_index_import() };
		case "metadata-refresh":
			return { title: m.admin_workers_operation_type_metadata_fetch() };
		case "image-processing":
			return { title: m.admin_workers_operation_type_image_optimization() };
		case "library-errors-check":
			return { title: m.admin_worker_integrity_verification() };
		case "stream-init":
			return { title: m.admin_workers_operation_type_transcode_init() };
		case "trickplay-generate":
			return { title: m.admin_workers_operation_type_trickplay() };
		case "offline-sync":
			return { title: m.admin_worker_offline_job_sync() };
		default: {
			// Plugin jobs are namespaced `${pluginId}:${jobName}` by the server (the job
			// name is plugin-supplied or a generated `job-N`); format from the id itself.
			const pluginTitle = formatPluginJobTitle(workerId);

			return { title: pluginTitle ?? workerId };
		}
	}
}

/** `org.reelvault.intro-skipper:analyze-all` (or any plugin's namespaced job id) → `intro-skipper: analyze-all`; undefined when not namespaced. */
function formatPluginJobTitle(namespacedId: string): string | undefined {
	const separator = namespacedId.indexOf(":");
	if (separator <= 0) return undefined;

	const pluginName = namespacedId.slice(0, separator).replace("org.reelvault.", "") || "plugin";
	const actionName =
		namespacedId
			.slice(separator + 1)
			.split(":")
			.join(" ") || m.admin_worker_plugin_job();

	return `${pluginName}: ${actionName}`;
}

export function getScheduledTaskMeta(taskId: string): { title: string; description: string } {
	switch (taskId) {
		case "library-scan":
			return {
				title: m.admin_worker_scan_media_library(),
				description: m.admin_worker_change_detector(),
			};
		case "media-files-refresh-all":
			return {
				title: m.admin_worker_refresh_tech_data(),
				description: m.admin_worker_stream_reanalysis(),
			};
		case "library-errors-check":
			return {
				title: m.admin_worker_check_library_errors(),
				description: m.admin_worker_integrity_verifier(),
			};
		case "clean-up-database":
			return {
				title: m.admin_worker_history_log_cleanup(),
				description: m.admin_worker_expired_history_pruner(),
			};
		case "clean-up-transcodes":
			return {
				title: m.admin_worker_transcode_cleanup(),
				description: m.admin_workers_hls_cleanup_desc(),
			};
		case "clean-up-plugin-blobs":
			return {
				title: m.admin_worker_plugin_temp_cleanup(),
				description: m.admin_worker_expired_temp_pruner(),
			};
		case "offline-sync":
			return {
				title: m.admin_worker_offline_job_sync(),
				description: m.admin_worker_progress_sync(),
			};
		case "image-processing":
			return {
				title: m.admin_worker_image_processing(),
				description: m.admin_worker_thumbnail_optimizer(),
			};
		case "metadata-refresh":
			return {
				title: m.admin_worker_refreshing_metadata(),
				description: m.admin_worker_metadata_fetcher(),
			};
		case "media-file-analysis":
			return {
				title: m.admin_worker_deep_file_analysis(),
				description: m.admin_worker_analyzes_streams(),
			};
		case "media-file-ingest":
			return {
				title: m.admin_worker_single_file_indexing(),
				description: m.admin_workers_single_file_import_desc(),
			};
		case "media-file-technical-refresh":
			return {
				title: m.admin_worker_single_tech_refresh(),
				description: m.admin_worker_codec_reread(),
			};
		case "stream-init":
			return {
				title: m.admin_workers_stream_init(),
				description: m.admin_worker_playback_prep(),
			};
		default:
			// Plugin tasks arrive namespaced (`${pluginId}:${jobName}`) with the
			// server-provided name/description on the WorkerSummary: keep the raw id
			// as the title sentinel so callers fall back to that name, and leave the
			// description empty so they fall back to the server description.
			if (formatPluginJobTitle(taskId) !== undefined) {
				return { title: taskId, description: "" };
			}

			return {
				title: taskId,
				description: m.admin_workers_background_job_for({ taskId }),
			};
	}
}

// Shared 1 Hz clock for the worker dialog — ONE interval for all visible rows
// (the old per-row useCurrentTime ran N timers → N rerenders/s). The timer
// lives only while at least one row is subscribed and pauses when hidden.
const clockListeners = new Set<() => void>();
let clockNow = Date.now();
let clockTimer: number | undefined;
let onVisibilityChange: (() => void) | null = null;

function tickClock() {
	clockNow = Date.now();
	for (const listener of clockListeners) listener();
}

function subscribeClock(listener: () => void) {
	clockListeners.add(listener);
	if (clockListeners.size === 1) {
		clockNow = Date.now();
		clockTimer = window.setInterval(tickClock, 1_000);
		onVisibilityChange = () => {
			if (document.hidden) {
				if (clockTimer !== undefined) window.clearInterval(clockTimer);

				clockTimer = undefined;
			} else {
				clockTimer = window.setInterval(tickClock, 1_000);
				tickClock();
			}
		};
		document.addEventListener("visibilitychange", onVisibilityChange);
	}

	return () => {
		clockListeners.delete(listener);
		if (clockListeners.size === 0) {
			if (clockTimer !== undefined) window.clearInterval(clockTimer);

			clockTimer = undefined;
			if (onVisibilityChange) document.removeEventListener("visibilitychange", onVisibilityChange);

			onVisibilityChange = null;
		}
	};
}

const noopSubscribe = () => () => {
	// Intentionally empty — unsubscription is a no-op for finished workers.
};
const getClockSnapshot = () => clockNow;

export function useCurrentTime(active = true) {
	return useSyncExternalStore(active ? subscribeClock : noopSubscribe, getClockSnapshot, getClockSnapshot);
}
