import { ReelVaultError } from "@reelvault/sdk/client";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { usePlaybackSession } from "@/client/hooks/use-playback-session";
import {
	selectFileResumePositionSeconds,
	usePlayerFileProgress,
	usePlayerMediaFile,
	usePlayerMetadata,
} from "@/client/hooks/use-player-queries";
import { usePlaybackPreRoll } from "@/client/hooks/use-plugin-ui";
import { useProfilePreferences } from "@/client/hooks/use-profile-preferences";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { AppPlayer } from "./app-player";
import { announcePlayerChange } from "./components/player-announcer.store";
import { useClientCapabilities } from "./hooks/use-client-capabilities";
import type { PendingChange } from "./player-context";
import type { PlaybackSettingsActions, PlayerMediaFile } from "./utils/player.types";

const MAX_BITRATE_STORAGE_KEY = "reelvault:player:maxBitrate";

const CinemaPreRollOverlay = lazy(async () => {
	const mod = await import("./components/cinema-pre-roll-overlay");

	return { default: mod.CinemaPreRollOverlay };
});

const getStoredBitrate = (): number | undefined => {
	if (typeof window === "undefined") return undefined;

	try {
		const parsed = Number.parseInt(localStorage.getItem(MAX_BITRATE_STORAGE_KEY) ?? "", 10);

		return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
	} catch {
		return undefined;
	}
};

function storeBitrate(value: number | undefined): void {
	try {
		if (value === undefined) localStorage.removeItem(MAX_BITRATE_STORAGE_KEY);
		else localStorage.setItem(MAX_BITRATE_STORAGE_KEY, String(value));
	} catch {
		// ignore
	}
}

function isDefined<T>(value: T | null | undefined): value is T {
	return value !== null && value !== undefined;
}

function qualityLabel(bitrate: number | undefined): string {
	if (bitrate === 5000) return m.player_quality_high();
	if (bitrate === 2500) return m.player_quality_hd();
	if (bitrate === 1200) return m.player_saver();

	return m.player_quality_auto();
}

function shouldInitializeState(hasInitialized: boolean, isInitialDataLoading: boolean): boolean {
	return !(hasInitialized || isInitialDataLoading);
}

function isPlaybackDataLoading(
	profileLoading: boolean,
	preferencesLoading: boolean,
	mediaFilePending: boolean,
	metadataPending: boolean,
	progressPending: boolean,
): boolean {
	return profileLoading || preferencesLoading || mediaFilePending || metadataPending || progressPending;
}

function firstStartBlockingError(queries: ReadonlyArray<{ isError: boolean; data: unknown; error: unknown }>): { error: unknown } | null {
	for (const query of queries) {
		if (query.isError && query.data === undefined) return { error: query.error };
	}

	return null;
}

function isPlayerStartDataLoading(input: {
	isProfileLoading: boolean;
	isPreferencesLoading: boolean;
	mediaFilePending: boolean;
	metadataId: string | undefined;
	metadataPending: boolean;
	isProgressReady: boolean;
}): boolean {
	return isPlaybackDataLoading(
		input.isProfileLoading,
		input.isPreferencesLoading,
		input.mediaFilePending,
		Boolean(input.metadataId) && input.metadataPending,
		Boolean(input.metadataId) && !input.isProgressReady,
	);
}

function isPlayerStartDataReady(hasMediaFile: boolean, hasMetadata: boolean, isProgressReady: boolean): boolean {
	return hasMediaFile && hasMetadata && isProgressReady;
}

function canStartPlaybackSession(
	hasInitialized: boolean,
	mediaFileId: string,
	capabilities: unknown,
	startDataReady: boolean,
	preRollActive: boolean,
): boolean {
	return hasInitialized && Boolean(mediaFileId) && Boolean(capabilities) && startDataReady && !preRollActive;
}

function isFinitePositiveResume(value: number | undefined): value is number {
	return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Start-blocking player reads, mounted once per media file; the progress query freezes after its snapshot. */
function usePlayerStartData(mediaFileId: string, hasUrlResume: boolean) {
	const [progressSnapshotTaken, setProgressSnapshotTaken] = useState(false);
	const mediaFileQuery = usePlayerMediaFile(mediaFileId);
	const metadataId = mediaFileQuery.data?.metadataId;
	const metadataQuery = usePlayerMetadata(metadataId ?? "");
	const progressQuery = usePlayerFileProgress(metadataId ?? "", { enabled: !(hasUrlResume || progressSnapshotTaken) });
	const isProgressReady = hasUrlResume || (isDefined(progressQuery.data) && !progressQuery.isFetching);
	if (!(hasUrlResume || progressSnapshotTaken) && isProgressReady) setProgressSnapshotTaken(true);
	usePageTitle(metadataQuery.data?.title);

	return { mediaFileQuery, metadataQuery, progressQuery, metadataId, isProgressReady };
}

function retryStartBlockingReads({
	profilePreferencesQuery,
	sessionQuery,
	mediaFileQuery,
	metadataQuery,
	progressQuery,
	hasMetadata,
	needsProgress,
}: {
	profilePreferencesQuery: { refetch: () => Promise<unknown> };
	sessionQuery: { refetch: () => Promise<unknown> };
	mediaFileQuery: { refetch: () => Promise<unknown> };
	metadataQuery: { refetch: () => Promise<unknown> };
	progressQuery: { refetch: () => Promise<unknown> };
	hasMetadata: boolean;
	needsProgress: boolean;
}): void {
	const reads = [profilePreferencesQuery.refetch(), sessionQuery.refetch(), mediaFileQuery.refetch()];
	if (hasMetadata) reads.push(metadataQuery.refetch());
	if (hasMetadata && needsProgress) reads.push(progressQuery.refetch());
	detach(() => Promise.all(reads));
}

function isPreRollBlocking(
	preRoll: { isEnabled: boolean; isPending: boolean; entries: readonly unknown[]; isLoadingManifest: boolean },
	hasFinished: boolean,
): boolean {
	return !hasFinished && (preRoll.isLoadingManifest || (preRoll.isEnabled && (preRoll.isPending || preRoll.entries.length > 0)));
}

function shouldShowPreRoll(isBlocking: boolean, entryCount: number): boolean {
	return isBlocking && entryCount > 0;
}

/** A preferences failure only blocks playback when there is no cached copy to play with. */
function hasQueryError(hasPreferencesError: boolean, hasPreferencesData: boolean): boolean {
	return hasPreferencesError && !hasPreferencesData;
}

function errorSurface(error: unknown): { title: string; description: string; canRetry: boolean; diagnosticError?: Error | null } {
	if (error instanceof ReelVaultError && error.code === ERROR_CODES.streamSessionTerminated) {
		return {
			title: m.player_stopped_by_admin(),
			description: m.player_stopped_by_admin_notice(),
			canRetry: false,
		};
	}

	return {
		title: m.player_playback_start_failed(),
		description: m.user_check_server_connection(),
		canRetry: true,
		diagnosticError: error instanceof Error ? error : null,
	};
}

function resolvePendingChange(isFetching: boolean, changeKind: PendingChange): PendingChange | null {
	return isFetching ? changeKind : null;
}

function PlaybackErrorView({
	title,
	description,
	error,
	onRetry,
}: {
	title: string;
	description: string;
	error?: Error | null | undefined;
	onRetry?: () => void;
}) {
	// A direct player link opened fresh has no in-app page to go back to; offer the
	// dashboard instead of a Back button that would leave the app or do nothing.
	const canGoBack = window.history.length > 1;

	return (
		<main className="bg-background flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
			<AppErrorState title={title} description={description} error={error} onRetry={onRetry} />
			<div className="flex flex-wrap justify-center gap-3">
				{canGoBack ? (
					<Button type="button" variant="outline" onClick={() => window.history.back()}>
						<ArrowLeft className="size-4" aria-hidden="true" /> {m.common_back()}
					</Button>
				) : (
					<Link to="/dashboard" className={buttonVariants({ variant: "outline" })}>
						{m.components_go_home()}
					</Link>
				)}
			</div>
		</main>
	);
}

function renderPlaybackError(error: unknown, retryPlayback: () => void) {
	const surface = errorSurface(error);

	return (
		<PlaybackErrorView
			title={surface.title}
			description={surface.description}
			error={surface.diagnosticError}
			onRetry={surface.canRetry ? retryPlayback : undefined}
		/>
	);
}

function createSettingsActions({
	setChangeKind,
	setMaxBitrate,
	setAudioStreamIndex,
	audioStreams,
}: {
	setChangeKind: (kind: PendingChange) => void;
	setMaxBitrate: (value: number | undefined) => void;
	setAudioStreamIndex: (index: number | undefined) => void;
	audioStreams: PlayerMediaFile["audioStreams"];
}): PlaybackSettingsActions {
	return {
		onQualityChange: (bitrate) => {
			setChangeKind("quality");
			setMaxBitrate(bitrate);
			announcePlayerChange(m.player_a11y_quality_changed({ label: qualityLabel(bitrate) }));
		},
		onAudioStreamChange: (index) => {
			setChangeKind("audio");
			setAudioStreamIndex(index);
			const stream = audioStreams.find((candidate) => candidate.index === index);
			announcePlayerChange(m.player_a11y_audio_changed({ label: stream?.language ?? m.player_default_track() }));
		},
	};
}

/** URL resume wins over the saved per-file position; both are optional. */
function resolveResumePosition(
	urlResume: number | undefined,
	progress: Parameters<typeof selectFileResumePositionSeconds>[0],
	mediaFileId: string,
	duration: number | null | undefined,
): number | undefined {
	return urlResume ?? selectFileResumePositionSeconds(progress, mediaFileId, duration) ?? undefined;
}

export default function PlayerByIdPage() {
	const { id } = useParams({ from: "/player/$id" });
	const { resume } = useSearch({ from: "/player/$id" });
	const urlResume = isFinitePositiveResume(resume) ? resume : undefined;

	const { profile, isLoading: isProfileLoading } = useCurrentUser();
	const profilePreferencesQuery = useProfilePreferences(profile?.id);
	const clientCapabilities = useClientCapabilities();

	// Start-blocking wave only: the media file + streams first, then the minimal
	// title context and saved resume position (both keyed by its metadataId).
	// An explicit finite positive URL resume replaces the saved one, so that
	// read is skipped instead of holding playback start.
	// Markers, chapters, subtitles, episode context, next episode and saved
	// preferences mount with the controller after the session/player shell exists.
	const { mediaFileQuery, metadataQuery, progressQuery, metadataId, isProgressReady } = usePlayerStartData(id, urlResume !== undefined);

	const [hasInitializedState, setHasInitializedState] = useState(false);
	// Quality choice persists locally (same scope as volume/muted) so it survives
	// reloads and carries over to the next episode without re-selecting it.
	const [maxBitrate, setMaxBitrateState] = useState<number | undefined>(getStoredBitrate);
	const setMaxBitrate = (value: number | undefined) => {
		setMaxBitrateState(value);
		storeBitrate(value);
	};
	// Only a manual in-session audio switch sets this — the initial session is
	// always decided server-side (preferences, per-title resume state).
	const [audioStreamIndex, setAudioStreamIndex] = useState<number | undefined>();
	// What the next session fetch is for, so the overlay can say so instead of "changing quality".
	const [changeKind, setChangeKind] = useState<PendingChange>("quality");

	const isStartDataReady = isPlayerStartDataReady(Boolean(mediaFileQuery.data), Boolean(metadataQuery.data), isProgressReady);
	const isInitialDataLoading = isPlayerStartDataLoading({
		isProfileLoading,
		isPreferencesLoading: profilePreferencesQuery.isLoading,
		mediaFilePending: mediaFileQuery.isPending,
		metadataId,
		metadataPending: metadataQuery.isPending,
		isProgressReady,
	});
	// Latches once the initial data is in, so session creation stays enabled from then on.
	// Adjusting state during render makes the flag true on the same render, not one commit later.
	if (shouldInitializeState(hasInitializedState, isInitialDataLoading)) setHasInitializedState(true);

	// Cinema mode: a plugin declaring playbackPreRoll (e.g. Cinemamode) supplies
	// trailers shown before the title starts. While they play, session creation
	// is held back — the session only starts when the actual feature does.
	const preRoll = usePlaybackPreRoll(id);
	const [hasPreRollFinished, setHasPreRollFinished] = useState(false);
	const isPreRollActive = isPreRollBlocking(preRoll, hasPreRollFinished);

	const sessionQuery = usePlaybackSession(id, clientCapabilities, maxBitrate, audioStreamIndex, {
		enabled: canStartPlaybackSession(hasInitializedState, id, clientCapabilities, isStartDataReady, isPreRollActive),
	});

	if (shouldShowPreRoll(isPreRollActive, preRoll.entries.length)) {
		return (
			<Suspense fallback={<AppLoadingState label={m.player_preparing_playback()} className="bg-background min-h-screen" />}>
				<CinemaPreRollOverlay
					entries={preRoll.entries}
					featureTitle={metadataQuery.data?.title}
					onDone={() => setHasPreRollFinished(true)}
				/>
			</Suspense>
		);
	}

	const retryPlayback = () =>
		retryStartBlockingReads({
			profilePreferencesQuery,
			sessionQuery,
			mediaFileQuery,
			metadataQuery,
			progressQuery,
			hasMetadata: Boolean(metadataId),
			needsProgress: urlResume === undefined,
		});

	// A failed first read of a start-blocking resource must surface as an error
	// with a retry, not as endless "preparing playback": without data the loading
	// gate below would stay true forever and the error state would never be reached.
	const startBlockingFailure = firstStartBlockingError([mediaFileQuery, metadataQuery, progressQuery]);
	if (startBlockingFailure) {
		return renderPlaybackError(startBlockingFailure.error, retryPlayback);
	}

	if (isInitialDataLoading || sessionQuery.isPending || !isStartDataReady || !isDefined(mediaFileQuery.data) || !id) {
		return <AppLoadingState label={m.player_preparing_playback()} className="bg-background min-h-screen" />;
	}

	// A failed refetch of the start-blocking resources or the preferences keeps
	// the player mounted on the cached data instead of tearing down the session mid-playback.
	if (
		!(isDefined(profile) && isDefined(sessionQuery.data)) ||
		hasQueryError(Boolean(profilePreferencesQuery.error), isDefined(profilePreferencesQuery.preferences))
	) {
		return renderPlaybackError(sessionQuery.error ?? profilePreferencesQuery.error, retryPlayback);
	}

	const mediaFile = mediaFileQuery.data;

	return (
		<AppPlayer
			mediaFileId={id}
			mediaFile={mediaFile}
			session={sessionQuery.data}
			resumePositionSeconds={resolveResumePosition(urlResume, progressQuery.data, id, mediaFile.duration)}
			onSessionExpired={sessionQuery.reconnect}
			settings={{ maxBitrate, audioStreamIndex }}
			settingsActions={createSettingsActions({
				setChangeKind,
				setMaxBitrate,
				setAudioStreamIndex,
				audioStreams: mediaFile.audioStreams,
			})}
			pendingChange={resolvePendingChange(sessionQuery.isFetching, changeKind)}
			title={metadataQuery.data?.title ?? ""}
			profileId={profile.id}
			profilePreferences={profilePreferencesQuery.preferences}
		/>
	);
}
