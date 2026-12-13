import type { ClientCapabilities, MyPlaybackSessionsResponse, PlaybackCommand } from "@reelvault/sdk";
import type { SessionQueueResponse } from "@reelvault/sdk/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { safeUuid } from "@/utils/id-utils";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";

import { pollWhile } from "../utils/poll-while";
import { playbackSessionKeys } from "../utils/query-keys";

export function usePlaybackSession(
	mediaFileId: string | undefined,
	capabilities: ClientCapabilities | undefined,
	maxBitrate?: number,
	audioStreamIndex?: number,
	options?: { enabled?: boolean },
) {
	const enabled = options?.enabled ?? true;
	const [session, setSession] = useState<SessionQueueResponse>();
	const activeSessionIdRef = useRef<string | null>(null);
	const requestedConfigurationRef = useRef<string | null>(null);
	const requestGenerationRef = useRef(0);
	const isMountedRef = useRef<boolean>(true);
	// Explicit boolean return keeps control-flow narrowing from freezing the
	// ref's initial value inside the memoized callbacks below.
	const isMounted = useCallback((): boolean => isMountedRef.current, []);

	// Client-state gates only: no session without a file, and codec capabilities
	// must be known before asking the server for a decision. Everything else
	// (ranges, defaults, null/undefined handling) is owned by the server
	// contract — raw values go out as-is.
	const request = useMemo(
		() =>
			enabled && mediaFileId?.trim() && capabilities
				? {
						mediaFileId,
						videoCodecs: capabilities.videoCodecs,
						audioCodecs: capabilities.audioCodecs,
						maxBitrate,
						audioStreamIndex,
						// HDR render path — sent only when non-empty so SDR clients keep the
						// exact same request shape as before (no session-shape churn).
						...(capabilities.hdrTransfers?.length ? { hdrTransfers: capabilities.hdrTransfers } : {}),
					}
				: undefined,
		[enabled, mediaFileId, capabilities, maxBitrate, audioStreamIndex],
	);
	const configurationKey = request ? JSON.stringify(request) : undefined;

	// One idempotency key per logical session request: react-query retries reuse the
	// same key (server dedupes the duplicate), while a config change or an explicit
	// reconnect gets a fresh key so the server actually creates a new session.
	const idempotencyKeysRef = useRef(new Map<string, string>());

	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- transient playback session created directly into local state
	const mutation = useMutation({
		mutationFn: (body: NonNullable<typeof request>) => {
			const configKey = JSON.stringify(body);
			let idempotencyKey = idempotencyKeysRef.current.get(configKey);
			if (!idempotencyKey) {
				idempotencyKey = safeUuid();
				idempotencyKeysRef.current.set(configKey, idempotencyKey);
			}

			return reelvault.playbackSessions.create(body, { idempotencyKey });
		},
	});
	const { mutateAsync } = mutation;

	// Releasing an old/stale session is cleanup, not part of creating the new
	// one. Awaiting it here made a failed release fail the whole create() and
	// could re-create a session that was already valid.
	const releaseSession = useCallback((sessionId: string): void => {
		detach(() => reelvault.playbackSessions.release(sessionId));
	}, []);

	const create = useCallback(async () => {
		if (!(request && configurationKey && isMounted())) return;

		const generation = ++requestGenerationRef.current;
		requestedConfigurationRef.current = configurationKey;
		try {
			const nextSession = await mutateAsync(request);
			// A newer configuration request superseded this one while it was in
			// flight (bitrate/audio/HDR changes). Discard the stale session instead
			// of overwriting — and then releasing — the session the user is on.
			if (requestedConfigurationRef.current !== configurationKey || generation !== requestGenerationRef.current) {
				releaseSession(nextSession.sessionId);

				return;
			}

			if (!isMounted()) {
				releaseSession(nextSession.sessionId);

				return;
			}

			const previousSessionId = activeSessionIdRef.current;
			activeSessionIdRef.current = nextSession.sessionId;
			setSession(nextSession);
			if (previousSessionId && previousSessionId !== nextSession.sessionId) {
				releaseSession(previousSessionId);
			}
		} catch (error) {
			// Only clear the marker if it still belongs to this request. A slower
			// failed request must not invalidate a newer successful configuration.
			if (requestedConfigurationRef.current === configurationKey && generation === requestGenerationRef.current) {
				requestedConfigurationRef.current = null;
			}
			throw error;
		}
	}, [request, configurationKey, mutateAsync, isMounted, releaseSession]);

	useEffect(() => {
		if (!(request && configurationKey) || requestedConfigurationRef.current === configurationKey) return;

		// Transition keeps the session swap from blocking other renders; failures
		// are logged exactly like the previous detached .catch did.
		startTransition(async () => {
			try {
				await create();
			} catch (error) {
				console.error(error);
			}
		});
	}, [configurationKey, request, create]);

	// Closing the tab never unmounts the page, so the unmount cleanup below does not run and the
	// session would keep its stream slot until the inactivity timeout. A page that only goes into
	// the back/forward cache (`persisted`) is not leaving for good and keeps its session.
	useEffect(() => {
		const handlePageHide = (event: PageTransitionEvent) => {
			if (event.persisted) return;

			const sessionId = activeSessionIdRef.current;
			if (sessionId) releaseSession(sessionId);
		};
		window.addEventListener("pagehide", handlePageHide);

		return () => window.removeEventListener("pagehide", handlePageHide);
	}, [releaseSession]);

	useEffect(() => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
			requestedConfigurationRef.current = null;
			const sessionId = activeSessionIdRef.current;
			activeSessionIdRef.current = null;
			if (sessionId) releaseSession(sessionId);
		};
	}, [releaseSession]);

	const reconnect = async () => {
		if (!isMountedRef.current) return;

		requestedConfigurationRef.current = null;
		// A reconnect means the previous session is unusable — never dedupe against it.
		idempotencyKeysRef.current.clear();
		await create();
	};

	return {
		data: session,
		isPending: mutation.isPending && !session,
		isFetching: mutation.isPending,
		isError: mutation.isError && !session,
		error: mutation.error,
		refetch: create,
		reconnect,
	};
}

export function getPlaybackPlaylistUrl(sessionId: string, revision?: string) {
	const url = new URL(reelvault.playbackSessions.getPlaylistUrl(sessionId));
	if (revision) url.searchParams.set("revision", revision);

	return url.toString();
}

export function usePlaybackCommand(sessionId?: string) {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- transient remote playback command sent to active player
	return useMutation({
		mutationFn: async (command: PlaybackCommand) => {
			if (!sessionId) throw new Error("sessionId is required");

			// HTTP is the one send path: the server fans the command out to the
			// same subscribed players as the WS route, and its response reports
			// delivery. A second send after a lost WS ack executed commands twice.
			return await reelvault.playbackSessions.sendCommand(sessionId, command);
		},
		onError: (error) => toastError(m.toast_command_send_failed(), error),
	});
}

/** Composite session-init payload (progress, stream selection, completed state). */
export const playbackViewQueryOptions = (mediaFileId: string) => ({
	queryKey: playbackSessionKeys.playbackView(mediaFileId),
	// The view is sectioned by include in 1.7: ask for every section the player reads.
	queryFn: () =>
		reelvault.playbackSessions.getView(mediaFileId, {
			include: ["episode", "markers", "subtitles", "progress", "nextEpisode", "chapters", "subtitleDelayMs"],
		}),
	staleTime: 15_000,
});

/** Sessions started by this user on any device — remote-control page. */
export function useMyPlaybackSessions(options?: { refetchInterval?: number }) {
	return useQuery({
		queryKey: playbackSessionKeys.mine(),
		queryFn: () => reelvault.playbackSessions.listMine({ include: ["display"] }),
		// Realtime `playback:session:started/ended` events refresh the list, so the
		// poll only needs to be fast while a session is actually running. The
		// remote page refetches on started/ended, so no idle cadence is needed;
		// the active cadence keeps session summaries fresh while one runs.
		refetchInterval: pollWhile<MyPlaybackSessionsResponse>({
			isActive: (data) => (data?.data.length ?? 0) > 0,
			activeMs: options?.refetchInterval ?? 15_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
		refetchIntervalInBackground: false,
	});
}

/** Ends every playback session of the profile, on every device; the remote page's list refetches afterwards. */
export function useReleaseMyPlaybackSessions() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => reelvault.playbackSessions.releaseMine(),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: playbackSessionKeys.mine() });
		},
		onError: (error) => {
			toastError(m.user_playback_sessions_release_failed(), error);
		},
	});
}
