import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { useProfilePreferences } from "@/client/hooks/use-profile-preferences";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { DashboardRowPreferences } from "@/components/profile-preferences/dashboard-row-preferences";
import { DetailsViewPreferences } from "@/components/profile-preferences/details-view-preferences";
import { GeneralPreferencesGrid } from "@/components/profile-preferences/general-preferences-grid";
import { LibraryViewPreferences } from "@/components/profile-preferences/library-view-preferences";
import { SettingsCategory } from "@/components/profile-preferences/settings-category";
import { SpoilerFreePreference } from "@/components/profile-preferences/spoiler-free-preference";
import { WebDisplayPreferences } from "@/components/profile-preferences/web-display-preferences";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { isLocale } from "@/paraglide/runtime";
import { resetDevicePreferences } from "@/utils/device-preferences";
import { getAppLocale, setAppLocale } from "@/utils/locale";

import { CopyPreferencesDialog } from "../components/copy-preferences-dialog";
import { HiddenPages } from "../components/hidden-pages";
import { MutedNotificationTypes } from "../components/muted-notification-types";
import { NotificationCategories } from "../components/notification-categories";

interface GeneralPreferences {
	language: string;
	theme: "system" | "light" | "dark";
	continueWatchingMinutes: number;
	hideRatingOverlay: boolean;
}

/**
 * General profile preferences, in two labelled groups by where a choice lives:
 *
 * - "Profile settings" are server-backed and save immediately through the
 *   preferences mutation (optimistic, rolled back on error) — there is no
 *   draft state and no Save button, so a change applies everywhere at once.
 * - "This device" choices have no server profile field yet and stay in this
 *   browser's localStorage; the group says so and offers one reset.
 */
export function GeneralPreferencesSection({ profileId }: { profileId: string }) {
	const preferencesQuery = useProfilePreferences(profileId);
	const [copyOpen, setCopyOpen] = useState(false);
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

	const saveLanguage = async (language: string) => {
		await preferencesQuery.updatePreferences({ language });
		// A language change only lands in the UI after paraglide re-resolves its
		// locale (full reload) — switch once the patch is safely persisted.
		if (isLocale(language)) setAppLocale(language);
	};

	// Every control saves on change. The language select mirrors the locale the
	// UI is actually rendered in (paraglide's localStorage/browser strategies),
	// not the server default — otherwise a Polish browser showed "English"
	// here. Only an actual change away from that locale persists a language
	// server-side; the other fields diff against the server values.
	const updateGeneralPreferences = (patch: Partial<GeneralPreferences>) => {
		const { language, theme, continueWatchingMinutes, hideRatingOverlay } = patch;
		const delta: Partial<GeneralPreferences> = {};
		if (theme !== undefined && theme !== serverPreferences.theme) delta.theme = theme;
		if (continueWatchingMinutes !== undefined && continueWatchingMinutes !== serverPreferences.continueWatchingMinutes)
			delta.continueWatchingMinutes = continueWatchingMinutes;
		if (hideRatingOverlay !== undefined && hideRatingOverlay !== serverPreferences.hideRatingOverlay)
			delta.hideRatingOverlay = hideRatingOverlay;
		if (Object.keys(delta).length > 0) detach(preferencesQuery.updatePreferences(delta));

		if (language !== undefined && language !== getAppLocale()) detach(saveLanguage(language));
	};

	return (
		<div className="cinema-surface grid gap-x-10 gap-y-6 p-5 sm:p-8 2xl:grid-cols-2">
			{/* Notification and visibility blocks span both columns; the setting sections fill them in pairs on wide screens. */}
			<div className="flex flex-col gap-6 2xl:col-span-2">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div>
						<h2 className="text-xl font-semibold">{m.settings_profile_preferences_title()}</h2>
						<p className="text-muted-foreground mt-1 text-sm">{m.settings_profile_preferences_hint()}</p>
					</div>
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
				<GeneralPreferencesGrid
					preferences={{
						language: getAppLocale(),
						theme: serverPreferences.theme,
						continueWatchingMinutes: serverPreferences.continueWatchingMinutes,
						hideRatingOverlay: serverPreferences.hideRatingOverlay,
					}}
					onChange={updateGeneralPreferences}
				/>
			</SettingsCategory>

			<div className="flex flex-wrap items-start justify-between gap-4 2xl:col-span-2">
				<div>
					<h2 className="text-xl font-semibold">{m.settings_this_device_title()}</h2>
					<p className="text-muted-foreground mt-1 max-w-xl text-sm">{m.settings_this_device_hint()}</p>
				</div>
				<Button type="button" variant="outline" size="sm" onClick={() => resetDevicePreferences(profileId)}>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					{m.settings_this_device_reset()}
				</Button>
			</div>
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
			<SettingsCategory title={m.settings_web_display_title()} description={m.settings_web_display_hint()}>
				<WebDisplayPreferences profileId={profileId} />
			</SettingsCategory>
		</div>
	);
}
