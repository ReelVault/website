import { ReelVaultError } from "@reelvault/sdk/client";
import { useQuery } from "@tanstack/react-query";
import { useParams, useSearch } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { playbackViewQueryOptions, usePlaybackSession } from "@/client/hooks/use-playback-session";
import { usePlaybackPreRoll } from "@/client/hooks/use-plugin-ui";
import { useProfilePreferences } from "@/client/hooks/use-profiles";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { AppPlayer } from "./app-player";
import { CinemaPreRollOverlay } from "./components/cinema-pre-roll-overlay";
import { announcePlayerChange } from "./components/player-announcer";
import { useClientCapabilities } from "./hooks/use-client-capabilities";
import type { PendingChange } from "./player-context";

const getStoredBitrate = (): number | undefined => {
	if (typeof window === "undefined") return undefined;

	try {
		const parsed = Number.parseInt(localStorage.getItem("reelvault:player:maxBitrate") ?? "", 10);

		return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
	} catch {
		return undefined;
	}
};

function qualityLabel(bitrate: number | undefined): string {
	if (bitrate === 5000) return m.player_quality_high();
	if (bitrate === 2500) return m.player_quality_hd();
	if (bitrate === 1200) return m.player_saver();

	return m.player_quality_auto();
}

export default function PlayerByIdPage() {
	const { id } = useParams({ from: "/player/$id" });
	const { resume } = useSearch({ from: "/player/$id" });

	const { profile, isLoading: isProfileLoading } = useCurrentUser();
	const profilePreferencesQuery = useProfilePreferences(profile?.id);
	const clientCapabilities = useClientCapabilities();

	// One composite request carries the session-init surface (progress, markers,
	// subtitles, next-episode); the controller reads the same query — no
	// duplicated fetches for those.
	const viewQuery = useQuery({ ...playbackViewQueryOptions(id), enabled: Boolean(id) });
	usePageTitle(viewQuery.data?.metadata.title);

	const [hasInitializedState, setHasInitializedState] = useState(false);
	// Quality choice persists locally (same scope as volume/muted) so it survives
	// reloads and carries over to the next episode without re-selecting it.
	const [maxBitrate, setMaxBitrateState] = useState<number | undefined>(getStoredBitrate);
	const setMaxBitrate = (value: number | undefined) => {
		setMaxBitrateState(value);
		try {
			if (value === undefined) localStorage.removeItem("reelvault:player:maxBitrate");
			else localStorage.setItem("reelvault:player:maxBitrate", String(value));
		} catch {
			// ignore
		}
	};
	// Only a manual in-session audio switch sets this — the initial session is
	// always decided server-side (preferences, per-title resume state).
	const [audioStreamIndex, setAudioStreamIndex] = useState<number | undefined>();
	// What the next session fetch is for, so the overlay can say so instead of "changing quality".
	const [changeKind, setChangeKind] = useState<PendingChange>("quality");

	// The playback view carries the FULL media-file row — no separate getById.

	const isInitialDataLoading = isProfileLoading || profilePreferencesQuery.isLoading || viewQuery.isPending;
	// Latches once the initial data is in, so session creation stays enabled from then on.
	// Adjusting state during render makes the flag true on the same render, not one commit later.
	if (!(hasInitializedState || isInitialDataLoading)) setHasInitializedState(true);

	// Cinema mode: a plugin declaring playbackPreRoll (e.g. Cinemamode) supplies
	// trailers shown before the title starts. While they play, session creation
	// is held back — the session only starts when the actual feature does.
	const preRoll = usePlaybackPreRoll(id);
	const [hasPreRollFinished, setHasPreRollFinished] = useState(false);
	const isPreRollBlocking = preRoll.isEnabled && !hasPreRollFinished && (preRoll.isPending || preRoll.entries.length > 0);

	const sessionQuery = usePlaybackSession(id, clientCapabilities, maxBitrate, audioStreamIndex, {
		enabled: hasInitializedState && Boolean(id) && Boolean(clientCapabilities) && !isPreRollBlocking,
	});

	if (isPreRollBlocking && preRoll.entries.length > 0) {
		return (
			<CinemaPreRollOverlay
				entries={preRoll.entries}
				featureTitle={viewQuery.data?.metadata.title}
				onDone={() => setHasPreRollFinished(true)}
			/>
		);
	}

	if (isInitialDataLoading || sessionQuery.isPending || !viewQuery.data || !id) {
		return <AppLoadingState label={m.player_preparing_playback()} className="bg-background min-h-screen" />;
	}

	if (
		profilePreferencesQuery.error ||
		!profile ||
		(sessionQuery.isError && !sessionQuery.data) ||
		viewQuery.isError ||
		!sessionQuery.data
	) {
		const isTerminatedError = sessionQuery.error instanceof ReelVaultError && sessionQuery.error.code === "stream.session_terminated";
		const title = isTerminatedError ? (sessionQuery.error?.message ?? m.player_stopped_by_admin()) : m.player_playback_start_failed();
		const description = isTerminatedError ? m.player_stopped_by_admin_notice() : m.user_check_server_connection();

		return (
			<main className="bg-background flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
				<AppErrorState
					title={title}
					description={description}
					onRetry={
						isTerminatedError
							? undefined
							: () => detach(() => Promise.all([profilePreferencesQuery.refetch(), sessionQuery.refetch(), viewQuery.refetch()]))
					}
				/>
				<div className="flex flex-wrap justify-center gap-3">
					<Button type="button" variant="outline" onClick={() => window.history.back()}>
						<ArrowLeft className="size-4" aria-hidden="true" /> {m.common_back()}
					</Button>
				</div>
			</main>
		);
	}

	return (
		<AppPlayer
			mediaFileId={id}
			mediaFile={viewQuery.data.mediaFile}
			chapters={viewQuery.data.chapters ?? []}
			session={sessionQuery.data}
			resumePositionSeconds={resume}
			onSessionExpired={sessionQuery.reconnect}
			settings={{ maxBitrate, audioStreamIndex }}
			settingsActions={{
				onQualityChange: (bitrate) => {
					setChangeKind("quality");
					setMaxBitrate(bitrate);
					announcePlayerChange(m.player_a11y_quality_changed({ label: qualityLabel(bitrate) }));
				},
				onAudioStreamChange: (index) => {
					setChangeKind("audio");
					setAudioStreamIndex(index);
					const stream = viewQuery.data.mediaFile.audioStreams.find((candidate) => candidate.index === index);
					announcePlayerChange(m.player_a11y_audio_changed({ label: stream?.language ?? m.player_default_track() }));
				},
			}}
			pendingChange={sessionQuery.isFetching ? changeKind : null}
			title={viewQuery.data.metadata.title ?? ""}
			profileId={profile.id}
			profilePreferences={profilePreferencesQuery.preferences}
		/>
	);
}
