import { afterEach, describe, expect, mock, test } from "bun:test";

import type { AdminSettingsResetNotice } from "@/client/local-api";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The settings page lists reset keys once after a rollback and acknowledges the notice. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { SettingsResetNotice } = await import("@/pages/admin/settings/components/settings-reset-notice");

const NOTICE: AdminSettingsResetNotice = {
	resetKeys: ["system.database.backupUploadMaxBytes", "future.unknownSetting"],
	detectedAt: "2026-01-01T12:00:00.000Z",
};

const DETECTED_DATE = /Detected .*2026/;

afterEach(cleanup);
registerDomSuite();

describe("SettingsResetNotice", () => {
	test("lists every reset key and acknowledges the notice", () => {
		const onAcknowledge = mock(() => undefined);
		const view = render(<SettingsResetNotice notice={NOTICE} isAcknowledging={false} onAcknowledge={onAcknowledge} />);

		expect(view.getByText(m.admin_settings_reset_notice_title())).toBeTruthy();
		expect(view.getByText("system.database.backupUploadMaxBytes")).toBeTruthy();
		expect(view.getByText("future.unknownSetting")).toBeTruthy();
		expect(view.getByText(DETECTED_DATE)).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: m.admin_settings_reset_notice_dismiss() }));
		expect(onAcknowledge).toHaveBeenCalledTimes(1);
	});
});
