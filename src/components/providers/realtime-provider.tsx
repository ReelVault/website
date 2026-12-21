import type { AdminDownloadsResponse, DownloadJob, DownloadsListResponse, DownloadStatus, RealtimeEventMap } from "@reelvault/sdk";
import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { lazy, type ReactNode, startTransition, Suspense, useEffect, useRef } from "react";

import {
	isActiveMaintenance,
	maintenanceInvalidationKeys,
	pollMaintenanceStatus,
	publishMaintenanceProgress,
	useMaintenanceProgress,
} from "@/client/hooks/use-admin-maintenance";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import {
	getRealtimeStatus,
	onResyncReset,
	realtimeConnection,
	setRealtimeConnectionAllowed,
	subscribeRealtimeStatus,
	useRealtimeEvent,
} from "@/client/hooks/use-realtime";
import {
	adminKeys,
	adminSettingsKeys,
	discoveryKeys,
	downloadKeys,
	episodeKeys,
	libraryKeys,
	mediaKeys,
	mePlaybackKeys,
	metadataKeys,
	notificationKeys,
	playbackSessionKeys,
	seasonKeys,
	viewerKeys,
} from "@/client/utils/query-keys";
import { detach, noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { isPublicNoSessionPath } from "@/utils/public-paths";
import { buildSessionExpiredLoginUrl } from "@/utils/safe-link";
import { toast } from "@/utils/toast-facade";

// A worker-heavy operation (library scan, metadata refresh) emits one
// `worker:job:completed` per job — thousands for a large scan. Invalidating
// eagerly per event caused an N×keys refetch storm; collect the affected keys
// and flush once per window instead.
const INVALIDATION_COALESCE_MS = 400;

// Only mounted while a maintenance operation runs; keeps Progress (and the base-ui
// chunks behind it) out of the first-load graph.
const MaintenanceProgressCard = lazy(() => import("./maintenance-progress-card"));

type DownloadProgressUpdate = RealtimeEventMap["download:progress"];

interface DownloadProgressRow {
	id: string;
	progressPercent: number;
	status: DownloadStatus;
}

/** Patches one matching job in a cached downloads page, preserving its quota and other rows. */
function patchDownloadPage<T extends { data: DownloadProgressRow[] }>(
	cached: T | undefined,
	update: DownloadProgressUpdate,
): T | undefined {
	if (!(cached && Array.isArray(cached.data))) return cached;

	const jobIndex = cached.data.findIndex((job) => job.id === update.jobId);
	if (jobIndex === -1) return cached;

	const data = cached.data.map((job, index) =>
		index === jobIndex ? { ...job, progressPercent: update.percent, status: update.state } : job,
	);

	return { ...cached, data };
}

/** Everything realtime events update: refetched together when replay hits a gap. */
const RESYNC_QUERY_KEYS: readonly QueryKey[] = [
	libraryKeys.all,
	mediaKeys.files(),
	mediaKeys.adminFiles(),
	metadataKeys.all,
	episodeKeys.all,
	seasonKeys.all,
	discoveryKeys.all,
	notificationKeys.all,
	mePlaybackKeys.progressAll(),
	mePlaybackKeys.continueWatching(),
	downloadKeys.all,
	adminKeys.workerOperations(),
	adminKeys.workers(),
	adminKeys.workerOperationPrefix(),
	adminKeys.workerOperationJobsPrefix(),
	adminKeys.stats(),
	adminKeys.cacheStats(),
	// Resources and the own-sessions list are event-fed too (alerts/rescue
	// state; session started/ended): a resync gap that swallowed those events
	// must not leave them stale until the next poll/refetch.
	adminKeys.resources(),
	playbackSessionKeys.mine(),
	adminSettingsKeys.all,
	viewerKeys.permissions(),
	viewerKeys.server(),
];

/**
 * Owns the session-gated connection: the location boolean and current-user
 * reads live here so the event-handler body below never re-executes per
 * location publish. On signed-out-only pages the /v1/me probe is guaranteed
 * to 401 — skipped instead of logging noise the user can do nothing about.
 */
function RealtimeConnectionGate() {
	const isPublicPath = useLocation({ select: (location) => isPublicNoSessionPath(location.pathname) });
	const { profile, isAuthenticated, isLoading } = useCurrentUser({ enabled: !isPublicPath });

	useEffect(() => {
		if (isLoading) return;

		setRealtimeConnectionAllowed(isAuthenticated);
		if (isAuthenticated) {
			realtimeConnection.setProfileId(profile?.id);
			realtimeConnection.connect();
		}
	}, [isAuthenticated, isLoading, profile?.id]);

	return null;
}

/** Maintenance progress ticks execute only this leaf, not the provider body. */
function MaintenanceProgressGate() {
	const maintenanceProgress = useMaintenanceProgress();
	const activeOperationId = isActiveMaintenance(maintenanceProgress) ? maintenanceProgress.operationId : null;

	// Realtime delivers progress; the poll covers a frame lost during a reconnect.
	useEffect(() => {
		if (activeOperationId === null) return noopCleanup;
		const controller = new AbortController();
		detach(pollMaintenanceStatus(activeOperationId, controller.signal));

		return () => controller.abort();
	}, [activeOperationId]);

	if (!maintenanceProgress) return null;

	return (
		<Suspense fallback={null}>
			<MaintenanceProgressCard />
		</Suspense>
	);
}

export function RealtimeProvider({ children }: { children?: ReactNode }) {
	const queryClient = useQueryClient();

	const pendingInvalidations = useRef(new Map<string, QueryKey>());
	const invalidationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(
		() => () => {
			if (invalidationTimer.current) clearTimeout(invalidationTimer.current);
		},
		[],
	);

	const invalidateCoalesced = (keys: readonly QueryKey[]) => {
		for (const key of keys) pendingInvalidations.current.set(JSON.stringify(key), key);

		if (invalidationTimer.current) return;

		invalidationTimer.current = setTimeout(() => {
			invalidationTimer.current = null;
			const queued = [...pendingInvalidations.current.values()];
			pendingInvalidations.current.clear();
			startTransition(async () => {
				try {
					await Promise.all(queued.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
				} catch (error) {
					console.error("Realtime cache invalidation failed", error);
				}
			});
		}, INVALIDATION_COALESCE_MS);
	};

	// The server may come back changed after a drop (restore, update, restart) and events sent
	// meanwhile are lost: once the socket re-opens, refetch the queries on screen.
	useEffect(() => {
		let dropped = false;

		return subscribeRealtimeStatus(() => {
			const status = getRealtimeStatus();
			if (status === "reconnecting") {
				dropped = true;

				return;
			}

			if (status === "open" && dropped) {
				dropped = false;
				// Only what is on screen: invalidating every cached query after a
				// reconnect (combined with refetchOnReconnect) caused a full refetch
				// storm on flaky links.
				detach(queryClient.invalidateQueries({ type: "active" }));
			}
		});
	}, [queryClient]);

	// The replay window is bounded; when the server cannot fill a gap it sends a
	// reset marker instead of events. Refetch the caches realtime events feed,
	// without a toast — the indicator shows a brief, quiet status pill.
	useEffect(
		() =>
			onResyncReset(() => {
				detach(
					(async () => {
						try {
							await Promise.all(RESYNC_QUERY_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
						} catch (error) {
							console.error("Realtime resync cache invalidation failed", error);
						}
					})(),
				);
			}),
		[queryClient],
	);

	useRealtimeEvent("auth:session:revoked", () => {
		toast.error(m.components_realtime_session_terminated());
		const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
		window.location.assign(buildSessionExpiredLoginUrl(currentPath));
	});

	useRealtimeEvent("library:scan:completed", (data) => {
		toast.success(m.components_realtime_library_scan_finished({ libraryTitle: data.libraryTitle ?? "" }));
		invalidateCoalesced([libraryKeys.all, mediaKeys.files(), metadataKeys.all, episodeKeys.all, seasonKeys.all, discoveryKeys.all]);
	});

	// Worker jobs (scans, refreshes, transcodes) mutate media files and the
	// operation/worker lists — this replaces the former polls of those views.
	// The adminFiles entry also covers the former unconditional 30 s poll of
	// the admin media list.
	const workerInvalidationKeys: readonly QueryKey[] = [
		adminKeys.workerOperations(),
		adminKeys.workers(),
		adminKeys.workerOperationPrefix(),
		adminKeys.workerOperationJobsPrefix(),
		adminKeys.stats(),
		adminKeys.cacheStats(),
		mediaKeys.adminFiles(),
	];

	useRealtimeEvent("worker:job:completed", () => {
		invalidateCoalesced(workerInvalidationKeys);
	});

	useRealtimeEvent("worker:job:failed", () => {
		invalidateCoalesced(workerInvalidationKeys);
	});

	useRealtimeEvent("worker:operation:created", () => {
		invalidateCoalesced(workerInvalidationKeys);
	});

	// Download progress ticks patch the cached list pages (and their quota),
	// admin job pages and the per-job status directly, like the app does; the
	// terminal update still invalidates the download root. No polling while connected.
	useRealtimeEvent("download:progress", (data) => {
		queryClient.setQueriesData<DownloadsListResponse>({ queryKey: downloadKeys.listAll() }, (cached) => patchDownloadPage(cached, data));
		queryClient.setQueriesData<AdminDownloadsResponse>({ queryKey: downloadKeys.adminJobs() }, (cached) => patchDownloadPage(cached, data));
		const statusKey = downloadKeys.status(data.jobId);
		const status = queryClient.getQueryData<DownloadJob | null>(statusKey);
		if (status) {
			queryClient.setQueryData(statusKey, { ...status, progressPercent: data.percent, status: data.state });
		}
	});

	useRealtimeEvent("download:updated", () => {
		invalidateCoalesced([downloadKeys.all]);
	});

	// Scan start/progress drive the library scan-progress view; completion
	// keeps refreshing the library and media caches above.
	useRealtimeEvent("library:scan:started", () => {
		invalidateCoalesced([libraryKeys.scanProgress()]);
	});

	useRealtimeEvent("library:scan:progress", () => {
		invalidateCoalesced([libraryKeys.scanProgress()]);
	});

	// The payload is the REST transcode-progress shape for one session, so it
	// lands in that session's cache entry directly instead of a refetch.
	useRealtimeEvent("playback:transcode:progress", (data) => {
		queryClient.setQueryData(playbackSessionKeys.transcodeProgress(data.sessionId), data);
	});

	// Progress ticks (≤1/s per job, throttled server-side) keep the operations
	// list and the single-operation header (which carries the operation's own
	// percent) fresh — the per-job list keeps its gated poll, see use-admin-jobs.
	useRealtimeEvent("worker:progress", () => {
		invalidateCoalesced([adminKeys.workerOperations(), adminKeys.workerOperationPrefix()]);
	});

	// Watch progress saved on another device: the payload names a media file,
	// not the metadata row the progress cache keys by, so refresh the progress,
	// continue-watching and per-season watched-count views instead of waiting
	// out their stale time.
	useRealtimeEvent("playback:progress:updated", () => {
		invalidateCoalesced([mePlaybackKeys.progressAll(), mePlaybackKeys.continueWatching(), seasonKeys.progressAll()]);
	});

	// Resource alerts and rescue state ride along with the resources response
	// (their payloads stay untyped in the SDK, so nothing is read from them).
	useRealtimeEvent("system.resource_alert", () => {
		invalidateCoalesced([adminKeys.resources()]);
	});

	useRealtimeEvent("system.rescue_state", () => {
		invalidateCoalesced([adminKeys.resources()]);
	});

	// Another administrator saved or reset settings: reload them so this page
	// does not show stale values — and the announcement banner with them, since
	// the announcement is a system setting read through its own viewer slice.
	// System settings also feed the viewer capabilities (downloads/cast/
	// trickplay), which live in the permissions/server slices. Navigation does
	// not depend on system settings.
	useRealtimeEvent("settings:changed", () => {
		invalidateCoalesced([
			adminSettingsKeys.all,
			viewerKeys.announcement(),
			adminKeys.announcement(),
			viewerKeys.permissions(),
			viewerKeys.server(),
		]);
	});

	useRealtimeEvent("maintenance:progress", (data) => {
		publishMaintenanceProgress({
			operationId: data.operationId,
			action: data.action,
			stage: data.stage,
			...(data.percent === undefined ? {} : { percent: data.percent }),
			...(data.message ? { message: data.message } : {}),
			at: data.at,
			completed: false,
			failed: false,
		});
		invalidateCoalesced(maintenanceInvalidationKeys(data.action));
	});

	useRealtimeEvent("notification:created", (data) => {
		if (data.title) {
			toast.info(data.title, { description: data.message });
		}

		invalidateCoalesced([notificationKeys.all]);
	});

	return (
		<>
			<RealtimeConnectionGate />
			{children}
			<MaintenanceProgressGate />
		</>
	);
}
