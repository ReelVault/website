import { useProfilePreferences, useResetProfilePreferences } from "@/client/hooks/use-profile-preferences";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { ProfilePreferenceFields } from "@/components/profile-preferences/profile-preference-fields";
import { SectionHeading } from "@/components/section-heading";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import {
	normalizedPreferenceValue,
	PREFERENCE_STATE_KEYS,
	type PreferenceStateKey,
	type ProfilePreferencesState,
	toPreferencesState,
} from "@/types/profile-preferences";

import { SettingsFormFooter } from "../components/settings-form-footer";

interface PlaybackPreferencesSectionProps {
	profileId: string;
}

/** Language fields the server stores as nullable; the form edits them as "" for "none". */
const NULLABLE_LANGUAGE_KEYS = new Set<PreferenceStateKey>(["audioLanguage", "subtitleLanguage", "subtitleFallbackLanguages"]);

/**
 * Playback profile preferences. Every field is server-backed and saves
 * immediately through the preferences mutation (optimistic, rolled back on
 * error) — no draft state, no per-field resync merge, no Save button. The
 * only footer action left is restoring the server defaults.
 */
export function PlaybackPreferencesSection({ profileId }: PlaybackPreferencesSectionProps) {
	const preferencesQuery = useProfilePreferences(profileId);
	const resetPreferences = useResetProfilePreferences(profileId);
	const serverPreferences = preferencesQuery.preferences;

	if (!serverPreferences) {
		return (
			<div className="cinema-surface p-5 sm:p-8">
				{preferencesQuery.error ? (
					<AppErrorState error={preferencesQuery.error} onRetry={() => detach(preferencesQuery.refetch())} />
				) : (
					<AppLoadingState />
				)}
			</div>
		);
	}

	const updatePreferencesPatch = (patch: Partial<ProfilePreferencesState>) => {
		const delta: Record<string, unknown> = {};
		for (const key of PREFERENCE_STATE_KEYS) {
			if (!(key in patch)) continue;

			const value = patch[key];
			if (normalizedPreferenceValue(value) === normalizedPreferenceValue(serverPreferences[key])) continue;

			delta[key] = NULLABLE_LANGUAGE_KEYS.has(key) && value === "" ? null : value;
		}
		if (Object.keys(delta).length === 0) return;

		detach(preferencesQuery.updatePreferences(delta));
	};

	const handleReset = async () => {
		if (resetPreferences.isPending) return;

		// The mutation writes the defaults into the preferences cache, and the
		// fields (controlled by that cache) adopt them — theme included.
		await resetPreferences.mutateAsync();
	};

	return (
		<div className="cinema-surface grid gap-x-10 gap-y-6 p-5 sm:p-8 2xl:grid-cols-2">
			<div className="2xl:col-span-2">
				<SectionHeading title={m.admin_users_playback_prefs()} />
			</div>

			<ProfilePreferenceFields preferences={toPreferencesState(serverPreferences)} onChange={updatePreferencesPatch} />

			<div className="2xl:col-span-2">
				<SettingsFormFooter>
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
		</div>
	);
}
