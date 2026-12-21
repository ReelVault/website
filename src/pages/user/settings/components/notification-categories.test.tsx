import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Category switches persist through the existing muted-notification-types preference. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

let mutedTypes = "new_episode";
const updatePreferences = mock((_patch: { mutedNotificationTypes?: string }) => Promise.resolve());

const profilesModule = await import("@/client/hooks/use-profile-preferences");
await mock.module("@/client/hooks/use-profile-preferences", () => ({
	...profilesModule,
	useProfilePreferences: () => ({
		preferences: { mutedNotificationTypes: mutedTypes },
		updatePreferences,
		isSaving: false,
	}),
}));

const viewerModule = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewerModule,
	useViewer: () => ({ hasPermission: () => false }),
}));

const adminSettingsModule = await import("@/client/hooks/use-admin-settings");
await mock.module("@/client/hooks/use-admin-settings", () => ({
	...adminSettingsModule,
	useAdminSettings: () => ({ settings: undefined }),
}));

const { NotificationCategories } = await import("@/pages/user/settings/components/notification-categories");

afterEach(() => {
	cleanup();
	updatePreferences.mockClear();
	mutedTypes = "new_episode";
});

afterAll(() => {
	unregisterDom();
});

describe("notification category switches", () => {
	test("muting a category appends its name to the stored preference", () => {
		const view = render(<NotificationCategories profileId="profile-1" />);

		fireEvent.click(view.getByRole("checkbox", { name: m.settings_notification_category_library() }));

		expect(updatePreferences).toHaveBeenCalledWith({ mutedNotificationTypes: "new_episode,library" });
	});

	test("unmuting a category removes its name from the stored preference", () => {
		mutedTypes = "new_episode,library";
		const view = render(<NotificationCategories profileId="profile-1" />);

		fireEvent.click(view.getByRole("checkbox", { name: m.settings_notification_category_library() }));

		expect(updatePreferences).toHaveBeenCalledWith({ mutedNotificationTypes: "new_episode" });
	});

	test("security is shown as always on and cannot be switched off", () => {
		const view = render(<NotificationCategories profileId="profile-1" />);
		const security = view.getByRole("checkbox", { name: m.settings_notification_category_security() }) as HTMLInputElement;

		expect(security.checked).toBe(true);
		expect(security.disabled).toBe(true);
		fireEvent.click(security);
		expect(updatePreferences).not.toHaveBeenCalled();
	});
});
