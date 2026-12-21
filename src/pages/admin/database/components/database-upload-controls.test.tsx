import { afterEach, describe, expect, mock, test } from "bun:test";

import type { SystemSettingItemView, SystemSettingsGrouped } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Backup upload toggle in the database restore UI plus its cap and streaming context. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { readBackupUploadSettings } = await import("@/pages/admin/database/components/backup-upload-settings");
const { DatabaseUploadControls } = await import("@/pages/admin/database/components/database-upload-controls");

function setting(key: string, value: unknown): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false };
}

function settings(system: SystemSettingItemView[]): SystemSettingsGrouped {
	return {
		resources: [],
		workers: [],
		streaming: [],
		scanning: [],
		images: [],
		markers: [],
		trickplay: [],
		playback_defaults: [],
		downloads: [],
		network: [],
		system,
	};
}

afterEach(cleanup);
registerDomSuite();

describe("readBackupUploadSettings", () => {
	test("falls back to upload off and the 2 GiB default while settings load", () => {
		expect(readBackupUploadSettings(undefined)).toEqual({ enabled: false, maxBytes: 2 * 1024 ** 3 });
	});

	test("reads the server values for the toggle and upload cap", () => {
		const parsed = readBackupUploadSettings(
			settings([setting("system.database.backupUploadEnabled", true), setting("system.database.backupUploadMaxBytes", 4 * 1024 ** 3)]),
		);

		expect(parsed).toEqual({ enabled: true, maxBytes: 4 * 1024 ** 3 });
	});
});

describe("DatabaseUploadControls", () => {
	test("shows the toggle, disabled hint and cap context", () => {
		const onToggle = mock((_enabled: boolean) => undefined);
		const view = render(<DatabaseUploadControls enabled={false} maxBytes={2 * 1024 ** 3} isUpdating={false} onToggle={onToggle} />);

		const toggle = view.getByRole("switch", { name: m.admin_settings_backup_upload_enabled() });
		expect(view.getByText(m.admin_database_upload_disabled_hint())).toBeTruthy();
		expect(view.getByText(m.admin_database_upload_limit_hint({ limit: "2 GB" }))).toBeTruthy();

		fireEvent.click(toggle);
		expect(onToggle.mock.calls[0]?.[0]).toBe(true);
	});

	test("shows the enabled description and disables the toggle while saving", () => {
		const view = render(<DatabaseUploadControls enabled maxBytes={2 * 1024 ** 3} isUpdating onToggle={() => undefined} />);

		expect(view.getByText(m.admin_settings_backup_upload_enabled_description())).toBeTruthy();
		expect(view.getByRole("switch", { name: m.admin_settings_backup_upload_enabled() }).hasAttribute("data-disabled")).toBe(true);
	});
});
