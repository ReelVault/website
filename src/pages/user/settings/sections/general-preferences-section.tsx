import type React from "react";
import { useEffect, useState } from "react";
import { useProfilePreferences } from "@/client/hooks/use-profiles";
import { AsyncButton } from "@/components/async-button";
import { DashboardRowPreferences } from "@/components/profile-preferences/dashboard-row-preferences";
import { DetailsViewPreferences } from "@/components/profile-preferences/details-view-preferences";
import { GeneralPreferencesGrid } from "@/components/profile-preferences/general-preferences-grid";
import { LibraryViewPreferences } from "@/components/profile-preferences/library-view-preferences";
import { RatingScalePreference } from "@/components/profile-preferences/rating-scale-preference";
import { SettingsCategory } from "@/components/profile-preferences/settings-category";
import { SpoilerFreePreference } from "@/components/profile-preferences/spoiler-free-preference";
import { WebDisplayPreferences } from "@/components/profile-preferences/web-display-preferences";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { isLocale } from "@/paraglide/runtime";
import { getAppLocale, setAppLocale } from "@/utils/locale";
import { CopyPreferencesDialog } from "../components/copy-preferences-dialog";
import { HiddenPages } from "../components/hidden-pages";
import { MutedNotificationTypes } from "../components/muted-notification-types";
import { NotificationCategories } from "../components/notification-categories";
import { SettingsFormFooter } from "../components/settings-form-footer";

interface GeneralPreferences {
	language: string;
	theme: ProfilePreferencesTheme;
	continueWatchingMinutes: number;
	hideRatingOverlay: boolean;
}

type ProfilePreferencesTheme = "system" | "light" | "dark";

/** General (non-playback) profile preferences: interface language, theme and continue-watching threshold. */
export function GeneralPreferencesSection({ profileId }: { profileId: string }) {
	const { setTheme } = useTheme();
	const preferencesQuery = useProfilePreferences(profileId);
	const [copyOpen, setCopyOpen] = useState(false);
	const serverPreferences = preferencesQuery.preferences;
	// The select mirrors the locale the UI is actually rendered in (paraglide's
	// localStorage/browser strategies), not the server default — otherwise a
	// Polish browser showed "English" here. Saving persists the choice server-side.
	const [preferences, setPreferences] = useState<GeneralPreferences | undefined>(
		serverPreferences
			? {
					language: getAppLocale(),
					theme: serverPreferences.theme,
					continueWatchingMinutes: serverPreferences.continueWatchingMinutes,
					hideRatingOverlay: serverPreferences.hideRatingOverlay,
				}
			: undefined,
	);

	// Adopt fresh server preferences while rendering (React's documented
	// "adjust state when props change" pattern).
	const [lastSynced, setLastSynced] = useState(serverPreferences);
	if (serverPreferences && serverPreferences !== lastSynced) {
		setLastSynced(serverPreferences);
		setPreferences({
			language: getAppLocale(),
			theme: serverPreferences.theme,
			continueWatchingMinutes: serverPreferences.continueWatchingMinutes,
			hideRatingOverlay: serverPreferences.hideRatingOverlay,
		});
	}

	// Apply the server-assigned theme whenever fresh server preferences arrive.
	useEffect(() => {
		if (serverPreferences) {
			setTheme(serverPreferences.theme);
		}
	}, [serverPreferences, setTheme]);

	if (!preferences) return null;

	const updatePreferencesPatch = (patch: Partial<GeneralPreferences>) => {
		setPreferences((current) => (current ? { ...current, ...patch } : current));
	};

	const savePreferences = async () => {
		const synced = preferencesQuery.preferences;
		if (!synced) return;

		const patch: Partial<GeneralPreferences> = {};
		if (preferences.language !== synced.language) patch.language = preferences.language;

		if (preferences.theme !== synced.theme) patch.theme = preferences.theme;

		if (preferences.hideRatingOverlay !== synced.hideRatingOverlay) patch.hideRatingOverlay = preferences.hideRatingOverlay;

		if (preferences.continueWatchingMinutes !== synced.continueWatchingMinutes)
			patch.continueWatchingMinutes = preferences.continueWatchingMinutes;

		if (
			patch.language === undefined &&
			patch.theme === undefined &&
			patch.continueWatchingMinutes === undefined &&
			patch.hideRatingOverlay === undefined
		)
			return;

		await preferencesQuery.updatePreferences(patch);
		setTheme(preferences.theme);
		// A language change only lands in the UI after paraglide re-resolves its
		// locale (full reload) — switch once the patch is safely persisted.
		if (patch.language !== undefined && isLocale(patch.language)) setAppLocale(patch.language);
	};

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (preferencesQuery.isSaving || preferencesQuery.isLoading) return;

		detach(savePreferences());
	};

	return (
		<form onSubmit={handleSubmit} className="cinema-surface grid gap-x-10 gap-y-6 p-5 sm:p-8 2xl:grid-cols-2">
			{/* Notification and visibility blocks span both columns; the setting sections fill them in pairs on wide screens. */}
			<div className="flex flex-col gap-6 2xl:col-span-2">
				<div className="flex justify-end">
					<Button type="button" variant="outline" size="sm" onClick={() => setCopyOpen(true)}>
						{m.profile_copy_preferences()}
					</Button>
				</div>
				<CopyPreferencesDialog profileId={profileId} open={copyOpen} onOpenChange={setCopyOpen} />
				<div id="settings-notifications">
					<NotificationCategories profileId={profileId} />
				</div>
				<MutedNotificationTypes profileId={profileId} />
				<HiddenPages profileId={profileId} />
			</div>
			<SettingsCategory title={m.settings_general_title()} description={m.settings_general_hint()}>
				<GeneralPreferencesGrid preferences={preferences} onChange={updatePreferencesPatch} />
			</SettingsCategory>
			<SettingsCategory title={m.settings_details_view_title()} description={m.settings_details_view_hint()}>
				<SpoilerFreePreference />
				<DetailsViewPreferences />
			</SettingsCategory>
			<SettingsCategory title={m.settings_dashboard_rows_title()} description={m.settings_dashboard_rows_hint()}>
				<DashboardRowPreferences />
			</SettingsCategory>
			<SettingsCategory id="settings-view" title={m.settings_library_view_title()} description={m.settings_library_view_hint()}>
				<LibraryViewPreferences />
			</SettingsCategory>
			<SettingsCategory title={m.web_rating_scale_label()}>
				<RatingScalePreference />
			</SettingsCategory>
			<SettingsCategory title={m.settings_web_display_title()} description={m.settings_web_display_hint()}>
				<WebDisplayPreferences profileId={profileId} />
			</SettingsCategory>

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
				</SettingsFormFooter>
			</div>
		</form>
	);
}
