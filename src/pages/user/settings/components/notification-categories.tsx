import { useAdminSettings } from "@/client/hooks/use-admin-settings";
import { useProfilePreferences } from "@/client/hooks/use-profile-preferences";
import { useViewer } from "@/client/hooks/use-viewer";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import {
	MUTABLE_NOTIFICATION_CATEGORIES,
	type MutableNotificationCategory,
	parseMutedNotificationTypes,
	setNotificationCategoryMuted,
} from "@/utils/notification-preferences";

import { NotificationDeliverySummary } from "./notification-delivery-summary";

/** Per-profile category opt-outs stored in the existing `mutedNotificationTypes` preference. */
export function NotificationCategories({ profileId }: { profileId: string }) {
	const { preferences, updatePreferences, isSaving } = useProfilePreferences(profileId);
	const { hasPermission } = useViewer();
	// The system settings route is admin-only; without permission there is no
	// server contract for the effective delivery timing, so only the explanation
	// below is shown.
	const { settings } = useAdminSettings({ enabled: hasPermission("settings.manage") });

	if (!preferences) return null;

	const labels: Record<MutableNotificationCategory, string> = {
		library: m.settings_notification_category_library(),
		playback: m.settings_notification_category_playback(),
		system: m.settings_notification_category_system(),
		plugins: m.settings_notification_category_plugins(),
	};
	const muted = new Set(parseMutedNotificationTypes(preferences.mutedNotificationTypes));
	const toggle = (category: MutableNotificationCategory, checked: boolean) => {
		detach(
			updatePreferences({
				mutedNotificationTypes: setNotificationCategoryMuted(preferences.mutedNotificationTypes, category, !checked),
			}),
		);
	};

	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="text-sm font-medium">{m.settings_notification_categories_title()}</legend>
			<p className="text-muted-foreground text-xs">{m.settings_notification_categories_hint()}</p>
			{MUTABLE_NOTIFICATION_CATEGORIES.map((category) => (
				<label key={category} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm sm:min-h-0">
					<input
						type="checkbox"
						className="accent-primary size-4"
						checked={!muted.has(category)}
						disabled={isSaving}
						aria-label={labels[category]}
						onChange={(event) => toggle(category, event.currentTarget.checked)}
					/>
					<span>{labels[category]}</span>
				</label>
			))}
			<div className="flex min-h-10 items-center gap-2 text-sm sm:min-h-0">
				<input
					type="checkbox"
					className="accent-primary size-4"
					checked
					readOnly
					disabled
					aria-label={m.settings_notification_category_security()}
				/>
				<span>{m.settings_notification_category_security()}</span>
			</div>
			<p className="text-muted-foreground text-xs">{m.settings_notifications_security_always_on()}</p>
			<p className="text-muted-foreground text-xs">{m.settings_notifications_delivery_hint()}</p>
			<NotificationDeliverySummary settings={settings} />
		</fieldset>
	);
}
