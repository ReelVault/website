import { Activity, PauseCircle, Video, Wifi } from "lucide-react";
import { useState } from "react";
import { getReelVaultApiUrl } from "@/client/client";
import { useAdminLiveActivity, useTerminateLiveStream, useTerminateLiveStreams } from "@/client/hooks/use-admin-live-activity";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { translateLiveActivityKey } from "@/utils/translate-live-activity";
import { ActiveDeviceCard } from "./live-activity/active-device-card";
import { EndedSessionsList } from "./live-activity/ended-sessions-list";
import { LiveMaintenanceBanner } from "./live-activity/live-maintenance-banner";
import { LiveStreamCard } from "./live-activity/live-stream-card";

/** Opens the FFmpeg log zip of an active session; the browser sends the admin session cookie with it. */
function openSessionLog(sessionId: string) {
	window.open(`${getReelVaultApiUrl()}/v1/admin/live-activity/${encodeURIComponent(sessionId)}/log`, "_blank", "noopener,noreferrer");
}

export function AdminLiveActivitySection() {
	const liveQuery = useAdminLiveActivity();
	const terminateMutation = useTerminateLiveStream();
	const [terminatingSessionId, setTerminatingSessionId] = useState<string | null>(null);
	const terminateManyMutation = useTerminateLiveStreams();
	const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());

	const data = liveQuery.data;

	// Called from the ConfirmAction on the stream card; the dialog closes once the stop request has finished.
	const handleTerminateStream = async (sessionId: string, viewer: string): Promise<void> => {
		if (terminateMutation.isPending) return;

		setTerminatingSessionId(sessionId);
		// The hook reports a failure itself.
		await terminateMutation.mutateAsync({ sessionId }).then(
			() => toast.success(m.admin_live_session_stopped_toast({ viewer })),
			() => null,
		);

		setTerminatingSessionId(null);
	};

	const toggleSelected = (sessionId: string) => {
		setSelectedIds((current) => {
			const next = new Set(current);
			if (next.has(sessionId)) next.delete(sessionId);
			else next.add(sessionId);

			return next;
		});
	};

	const handleTerminateSelected = async (sessionIds: string[]) => {
		try {
			await terminateManyMutation.mutateAsync({ ids: sessionIds });
			setSelectedIds(new Set());
		} catch {
			// Toast is handled by hook
		}
	};

	if (liveQuery.isLoading && !data) {
		return <AppLoadingState label={m.admin_checking_live_activity()} />;
	}

	// A failed read must not fall through to the "safe to update" defaults below:
	// unknown activity is not permission to restart the server under running streams.
	if (liveQuery.isError && !data) {
		return <AppErrorState title={m.admin_live_failed_to_fetch()} error={liveQuery.error} onRetry={() => detach(liveQuery.refetch())} />;
	}

	const activeStreams = data?.activeStreams ?? [];
	const activeDevices = data?.activeDevices ?? [];
	const canSafelyUpdate = data?.canSafelyUpdate ?? false;
	const warningText = data?.warning ? translateLiveActivityKey(data.warning.code, data.warning.params) : null;
	const activeStreamIds = activeStreams.map((stream) => stream.sessionId);
	// Only streams still on screen count: a stream that ended drops out of the selection.
	const selectedOnScreen = activeStreamIds.filter((sessionId) => selectedIds.has(sessionId));

	return (
		<div className="flex flex-col gap-6">
			<LiveMaintenanceBanner
				canSafelyUpdate={canSafelyUpdate}
				activeStreamsCount={activeStreams.length}
				activeDevicesCount={activeDevices.length}
				warningText={warningText}
			/>

			<div className="flex flex-col gap-3">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<Activity className="text-primary size-4.5 animate-pulse" />
						<h4 className="text-foreground text-sm font-bold">{m.admin_live_active_streams_title({ count: activeStreams.length })}</h4>
					</div>

					{data?.capacity && (
						<span className={data.capacity.active >= data.capacity.limit ? "text-warning text-xs" : "text-muted-foreground text-xs"}>
							{m.admin_live_capacity({ active: data.capacity.active, limit: data.capacity.limit })}
						</span>
					)}
					<span className="text-muted-foreground text-xs">{m.admin_telemetry_refresh_3s()}</span>
				</div>

				{activeStreams.length === 0 ? (
					<AppEmptyState icon={Video} title={m.admin_no_active_playbacks()} description={m.admin_nobody_watching()} />
				) : (
					<>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<label className="flex cursor-pointer items-center gap-2 text-xs">
								<input
									type="checkbox"
									className="accent-primary size-4"
									checked={selectedOnScreen.length === activeStreams.length}
									ref={(element) => {
										if (element) {
											element.indeterminate = selectedOnScreen.length > 0 && selectedOnScreen.length < activeStreams.length;
										}
									}}
									onChange={() => {
										setSelectedIds(selectedOnScreen.length === activeStreams.length ? new Set() : new Set(activeStreamIds));
									}}
								/>
								{m.admin_live_select_all()}
							</label>
							{selectedOnScreen.length > 0 && (
								<div className="flex items-center gap-2">
									<Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
										{m.admin_live_clear_selection()}
									</Button>
									<ConfirmAction
										trigger={
											<Button variant="destructive-outline" size="sm" disabled={terminateManyMutation.isPending}>
												<PauseCircle className="size-3.5" />
												{m.admin_live_stop_selected({ count: selectedOnScreen.length })}
											</Button>
										}
										title={m.admin_live_stop_selected_title({ count: selectedOnScreen.length })}
										description={m.admin_live_stop_selected_description()}
										confirmLabel={m.admin_live_stop_selected({ count: selectedOnScreen.length })}
										onConfirm={() => detach(handleTerminateSelected(selectedOnScreen))}
									/>
								</div>
							)}
						</div>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
							{activeStreams.map((stream) => (
								<div key={stream.sessionId} className="relative">
									<label className="bg-background/80 absolute top-3 left-3 z-10 flex size-6 cursor-pointer items-center justify-center rounded-md shadow-sm">
										<input
											type="checkbox"
											className="accent-primary size-4"
											checked={selectedIds.has(stream.sessionId)}
											onChange={() => toggleSelected(stream.sessionId)}
											aria-label={m.admin_live_select_session_named({ profile: stream.profileName, title: stream.title })}
										/>
									</label>
									<LiveStreamCard
										stream={stream}
										onTerminate={handleTerminateStream}
										isTerminating={terminatingSessionId === stream.sessionId}
										onDownloadLog={openSessionLog}
									/>
								</div>
							))}
						</div>
					</>
				)}
			</div>

			{activeDevices.length > 0 && (
				<div className="flex flex-col gap-3 pt-2">
					<div className="flex items-center gap-2">
						<Wifi className="text-muted-foreground size-4" />
						<h4 className="text-foreground text-xs font-bold">{m.admin_live_connected_devices_title({ count: activeDevices.length })}</h4>
					</div>

					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
						{activeDevices.map((device) => (
							<ActiveDeviceCard key={device.sessionId} device={device} />
						))}
					</div>
				</div>
			)}

			<EndedSessionsList />
		</div>
	);
}
