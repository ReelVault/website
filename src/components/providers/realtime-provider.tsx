import type { MaintenanceAction } from "@reelvault/sdk/common";
import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { type ReactNode, startTransition, useEffect, useRef, useState } from "react";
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
	episodeKeys,
	libraryKeys,
	mediaKeys,
	mePlaybackKeys,
	metadataKeys,
	notificationKeys,
	seasonKeys,
} from "@/client/utils/query-keys";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { detach, noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { isPublicNoSessionPath } from "@/utils/public-paths";
import { toast } from "@/utils/toast-facade";

// A worker-heavy operation (library scan, metadata refresh) emits one
// `worker:job:completed` per job — thousands for a large scan. Invalidating
// eagerly per event caused an N×keys refetch storm; collect the affected keys
// and flush once per window instead.
const INVALIDATION_COALESCE_MS = 400;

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
	adminKeys.workerOperations(),
	adminKeys.workers(),
	adminKeys.workerOperationPrefix(),
	adminKeys.workerOperationJobsPrefix(),
	adminKeys.stats(),
	adminKeys.cacheStats(),
	adminSettingsKeys.all,
];

function maintenanceActionLabel(action: MaintenanceAction): string {
	switch (action) {
		case "settings-import":
			return m.maintenance_action_settings_import();
		case "settings-reset":
			return m.maintenance_action_settings_reset();
		case "database-restore":
			return m.maintenance_action_database_restore();
		case "update-install":
			return m.maintenance_action_update_install();
		case "update-install-all":
			return m.maintenance_action_update_install_all();
		case "update-rollback":
			return m.maintenance_action_update_rollback();
		default:
			return action;
	}
}

/** One bounded card for the live destructive operation; terminal states clear themselves. */
function MaintenanceProgressCard() {
	const status = useMaintenanceProgress();
	const [dismissed, setDismissed] = useState<string | null>(null);
	if (!status || dismissed === status.operationId) return null;

	return (
		<div
			role="status"
			aria-live="polite"
			className="border-border bg-popover/95 text-popover-foreground fixed right-4 bottom-4 z-(--z-toast) flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 rounded-lg border p-3 shadow-lg backdrop-blur"
		>
			<div className="flex items-center justify-between gap-2">
				<span className="text-sm font-medium">{m.maintenance_progress_title({ action: maintenanceActionLabel(status.action) })}</span>
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					aria-label={m.maintenance_progress_dismiss()}
					onClick={() => setDismissed(status.operationId)}
				>
					<X className="size-3.5" aria-hidden="true" />
				</Button>
			</div>
			<p className="text-muted-foreground line-clamp-2 text-xs">
				{status.stage}
				{status.message ? ` — ${status.message}` : ""}
			</p>
			{status.percent !== undefined && <Progress value={status.percent} />}
			{(status.completed || status.failed) && (
				<p className={status.failed ? "text-destructive text-xs" : "text-success text-xs"}>
					{status.failed ? m.maintenance_progress_failed() : m.maintenance_progress_completed()}
				</p>
			)}
		</div>
	);
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient();
	const { pathname } = useLocation();
	// On signed-out-only pages the /v1/me probe is guaranteed to 401 — skip it
	// instead of logging noise the user can do nothing about.
	const { profile, isAuthenticated, isLoading } = useCurrentUser({ enabled: !isPublicNoSessionPath(pathname) });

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

	const maintenanceProgress = useMaintenanceProgress();
	const activeOperationId = isActiveMaintenance(maintenanceProgress) ? maintenanceProgress.operationId : null;

	// Realtime delivers progress; the poll covers a frame lost during a reconnect.
	useEffect(() => {
		if (activeOperationId === null) return noopCleanup;
		const controller = new AbortController();
		detach(pollMaintenanceStatus(activeOperationId, controller.signal));

		return () => controller.abort();
	}, [activeOperationId]);

	useEffect(() => {
		if (isLoading) return;

		setRealtimeConnectionAllowed(isAuthenticated);
		if (isAuthenticated) {
			realtimeConnection.setProfileId(profile?.id);
			realtimeConnection.connect();
		}
	}, [isAuthenticated, isLoading, profile?.id]);

	useRealtimeEvent("auth:session:revoked", () => {
		toast.error(m.components_realtime_session_terminated());
		window.location.assign("/auth/login");
	});

	useRealtimeEvent("library:scan:completed", (data) => {
		toast.success(m.components_realtime_library_scan_finished({ libraryTitle: data.libraryTitle ?? "" }));
		invalidateCoalesced([libraryKeys.all, mediaKeys.files(), metadataKeys.all, episodeKeys.all, seasonKeys.all, discoveryKeys.all]);
	});

	useRealtimeEvent("worker:job:completed", () => {
		invalidateCoalesced([
			adminKeys.workerOperations(),
			adminKeys.workers(),
			adminKeys.workerOperationPrefix(),
			adminKeys.workerOperationJobsPrefix(),
			adminKeys.stats(),
			adminKeys.cacheStats(),
			// worker jobs (scans, refreshes, transcodes) mutate media files — this
			// replaces the former unconditional 30 s poll of the admin media list
			mediaKeys.adminFiles(),
		]);
	});

	// Progress ticks (≤1/s per job, throttled server-side) keep the operations
	// list fresh between the poll fallbacks — lighter than shortening the poll.
	useRealtimeEvent("worker:progress", () => {
		invalidateCoalesced([adminKeys.workerOperations()]);
	});

	// Another administrator saved or reset settings: reload them so this page does not show stale values.
	useRealtimeEvent("settings:changed", () => {
		invalidateCoalesced([adminSettingsKeys.all]);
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
			{children}
			<MaintenanceProgressCard />
		</>
	);
}
