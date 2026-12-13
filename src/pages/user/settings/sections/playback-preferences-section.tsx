import type React from "react";
import { useEffect, useState } from "react";
import { useProfilePreferences, useResetProfilePreferences } from "@/client/hooks/use-profiles";
import { AsyncButton } from "@/components/async-button";
import { ProfilePreferenceFields } from "@/components/profile-preferences/profile-preference-fields";
import { SectionHeading } from "@/components/section-heading";
import { useTheme } from "@/components/theme-provider";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { diffPreferences, EMPTY_PREFERENCES, type ProfilePreferencesState, toPreferencesState } from "@/types/profile-preferences";
import { SettingsFormFooter } from "../components/settings-form-footer";

interface PlaybackPreferencesSectionProps {
	profileId: string;
}

export function PlaybackPreferencesSection({ profileId }: PlaybackPreferencesSectionProps) {
	const { setTheme } = useTheme();
	const preferencesQuery = useProfilePreferences(profileId);
	const resetPreferences = useResetProfilePreferences(profileId);
	const serverPreferences = preferencesQuery.preferences;
	const [preferences, setPreferences] = useState<ProfilePreferencesState>(() =>
		serverPreferences ? toPreferencesState(serverPreferences) : EMPTY_PREFERENCES,
	);

	// Adopt fresh server preferences while rendering (React's documented
	// "adjust state when props change" pattern), but per field: a field the
	// user edited since the last sync keeps its unsaved value, while
	// untouched fields follow the server — the general-preferences pattern.
	// A fresh preferences identity (another session saved, a refetch landed)
	// must not discard edits still waiting for this form's Save.
	const [lastSyncedPreferences, setLastSyncedPreferences] = useState(serverPreferences);
	if (serverPreferences && serverPreferences !== lastSyncedPreferences) {
		setLastSyncedPreferences(serverPreferences);
		const next = toPreferencesState(serverPreferences);
		if (!lastSyncedPreferences) {
			setPreferences(next);
		} else {
			const previous = toPreferencesState(lastSyncedPreferences);
			const pick = <K extends keyof ProfilePreferencesState>(key: K) => (preferences[key] === previous[key] ? next[key] : preferences[key]);
			setPreferences({
				language: pick("language"),
				theme: pick("theme"),
				autoplay: pick("autoplay"),
				autoSkipIntro: pick("autoSkipIntro"),
				autoSkipCredits: pick("autoSkipCredits"),
				autoSkipRecap: pick("autoSkipRecap"),
				audioLanguage: pick("audioLanguage"),
				audioLanguageMode: pick("audioLanguageMode"),
				subtitleLanguage: pick("subtitleLanguage"),
				subtitleFallbackLanguages: pick("subtitleFallbackLanguages"),
				subtitlesEnabled: pick("subtitlesEnabled"),
				forcedSubtitlesOnly: pick("forcedSubtitlesOnly"),
				autoForcedSubtitles: pick("autoForcedSubtitles"),
				preferHearingImpaired: pick("preferHearingImpaired"),
				continueWatchingMinutes: pick("continueWatchingMinutes"),
				resumeRewindSeconds: pick("resumeRewindSeconds"),
				watchlistAutoRemoveWatched: pick("watchlistAutoRemoveWatched"),
				hideRatingOverlay: pick("hideRatingOverlay"),
				hdrMode: pick("hdrMode"),
				maxStreamingBitrateKbps: pick("maxStreamingBitrateKbps"),
				mutedNotificationTypes: pick("mutedNotificationTypes"),
				hiddenPages: pick("hiddenPages"),
				subtitleSize: pick("subtitleSize"),
				subtitlePosition: pick("subtitlePosition"),
				subtitleColor: pick("subtitleColor"),
				subtitleBackground: pick("subtitleBackground"),
			});
		}
	}

	// Apply the server-assigned theme whenever fresh server preferences
	// arrive — unless the user has an unsaved theme edit diverging from
	// the server one, which a resync must not silently revert.
	useEffect(() => {
		if (serverPreferences && preferences.theme === serverPreferences.theme) {
			setTheme(serverPreferences.theme);
		}
	}, [preferences, serverPreferences, setTheme]);

	const updatePreferencesPatch = (patch: Partial<ProfilePreferencesState>) => {
		setPreferences((current) => ({ ...current, ...patch }));
	};

	const savePreferences = async () => {
		const synced = preferencesQuery.preferences;
		if (synced) {
			const delta = diffPreferences(preferences, synced);
			if (Object.keys(delta).length === 0) return;

			await preferencesQuery.updatePreferences(delta);
		} else {
			await preferencesQuery.updatePreferences({
				language: preferences.language,
				theme: preferences.theme,
				autoplay: preferences.autoplay,
				autoSkipIntro: preferences.autoSkipIntro,
				autoSkipCredits: preferences.autoSkipCredits,
				autoSkipRecap: preferences.autoSkipRecap,
				audioLanguage: preferences.audioLanguage,
				audioLanguageMode: preferences.audioLanguageMode,
				subtitleLanguage: preferences.subtitleLanguage,
				subtitleFallbackLanguages: preferences.subtitleFallbackLanguages,
				subtitlesEnabled: preferences.subtitlesEnabled,
				forcedSubtitlesOnly: preferences.forcedSubtitlesOnly,
				autoForcedSubtitles: preferences.autoForcedSubtitles,
				preferHearingImpaired: preferences.preferHearingImpaired,
				continueWatchingMinutes: preferences.continueWatchingMinutes,
				resumeRewindSeconds: preferences.resumeRewindSeconds,
				watchlistAutoRemoveWatched: preferences.watchlistAutoRemoveWatched,
				hideRatingOverlay: preferences.hideRatingOverlay,
				hdrMode: preferences.hdrMode,
				maxStreamingBitrateKbps: preferences.maxStreamingBitrateKbps,
				subtitleSize: preferences.subtitleSize,
				subtitlePosition: preferences.subtitlePosition,
				subtitleColor: preferences.subtitleColor,
				subtitleBackground: preferences.subtitleBackground,
			});
		}

		setTheme(preferences.theme);
	};

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (preferencesQuery.isSaving || preferencesQuery.isLoading) return;

		detach(savePreferences());
	};

	const handleReset = async () => {
		if (resetPreferences.isPending) return;

		const defaults = await resetPreferences.mutateAsync();
		setPreferences(toPreferencesState(defaults));
		setTheme(defaults.theme);
	};

	return (
		<form onSubmit={handleSubmit} className="cinema-surface grid gap-x-10 gap-y-6 p-5 sm:p-8 2xl:grid-cols-2">
			<div className="2xl:col-span-2">
				<SectionHeading title={m.admin_users_playback_prefs()} />
			</div>

			<ProfilePreferenceFields preferences={preferences} onChange={updatePreferencesPatch} />

			<div className="2xl:col-span-2">
				<SettingsFormFooter>
					<AsyncButton
						type="submit"
						isPending={preferencesQuery.isSaving || preferencesQuery.isLoading}
						pendingLabel={m.user_saving_prefs()}
						className="min-h-11"
					>
						{m.admin_users_save_prefs()}
					</AsyncButton>
					<AsyncButton
						type="button"
						isPending={resetPreferences.isPending}
						pendingLabel={m.common_restoring()}
						onClick={() => {
							detach(handleReset());
						}}
						className="min-h-11"
					>
						{m.admin_settings_restore_default()}
					</AsyncButton>
				</SettingsFormFooter>
			</div>
		</form>
	);
}
