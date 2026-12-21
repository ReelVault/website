import { useEffect, useRef, useSyncExternalStore } from "react";

import {
	getRealtimeStatus,
	getResyncState,
	type RealtimeResyncState,
	type RealtimeStatus,
	subscribeRealtimeStatus,
	subscribeResyncState,
} from "@/client/hooks/use-realtime";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

function subscribe(callback: () => void) {
	return subscribeRealtimeStatus(callback);
}

function getSnapshot() {
	return getRealtimeStatus();
}

function getServerSnapshot(): "idle" {
	return "idle";
}

function subscribeResync(callback: () => void) {
	return subscribeResyncState(callback);
}

function getResyncSnapshot(): RealtimeResyncState {
	return getResyncState();
}

function getResyncServerSnapshot(): "idle" {
	return "idle";
}

/**
 * Renders a persistent "reconnecting" pill while the realtime socket is down
 * and toasts once when the connection is restored. A replay gap shows a brief
 * pill instead; neither interrupts the user with a second toast.
 */
export function RealtimeStatusIndicator() {
	const status = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
	const resyncState = useSyncExternalStore(subscribeResync, getResyncSnapshot, getResyncServerSnapshot);
	const prevStatus = useRef<RealtimeStatus>(status);

	useEffect(() => {
		if (prevStatus.current === "reconnecting" && status === "open") {
			toast.success(m.realtime_reconnected());
		}

		prevStatus.current = status;
	}, [status]);

	if (status === "reconnecting") {
		return (
			<div
				role="status"
				className="border-warning/30 bg-warning/10 text-warning flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
			>
				<span className="relative flex size-2">
					<span className="bg-warning absolute inline-flex size-full animate-ping rounded-full opacity-60" />
					<span className="bg-warning relative inline-flex size-2 rounded-full" />
				</span>
				{m.realtime_reconnecting()}
			</div>
		);
	}

	if (resyncState === "reset") {
		return (
			<div role="status" className="bg-muted text-muted-foreground flex items-center rounded-full px-2.5 py-1 text-xs">
				{m.realtime_resync_refreshing()}
			</div>
		);
	}

	return null;
}
