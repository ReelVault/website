import { afterEach, describe, expect, mock, test } from "bun:test";

import type { AdminRestoreResultNotice } from "@/client/local-api";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The database page shows the persisted restore outcome once, including its pre-restore backup. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { RestoreResultNotice } = await import("@/pages/admin/database/components/restore-result-notice");

const NOTICE: AdminRestoreResultNotice = {
	fileName: "nightly.sqlite",
	outcome: "completed",
	reverted: false,
	fingerprintMismatch: false,
	operationId: "op-1",
	preRestoreBackup: "pre-restore.sqlite",
	completedAt: "2026-01-01T12:00:00.000Z",
	durationMs: 1500,
	acknowledged: false,
};

afterEach(cleanup);
registerDomSuite();

describe("RestoreResultNotice", () => {
	test("shows a completed restore with its pre-restore backup and acknowledges it once", () => {
		const onAcknowledge = mock(() => undefined);
		const view = render(<RestoreResultNotice notice={NOTICE} isAcknowledging={false} onAcknowledge={onAcknowledge} />);

		expect(view.getByText(m.admin_database_restore_result_completed_title())).toBeTruthy();
		expect(view.getByText(m.admin_database_restore_result_completed_description({ fileName: "nightly.sqlite" }))).toBeTruthy();
		expect(view.getByText(m.admin_database_restore_result_pre_backup({ fileName: "pre-restore.sqlite" }))).toBeTruthy();
		expect(view.getByText(m.admin_database_restore_result_duration({ duration: "1.5" }))).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: m.admin_database_restore_result_dismiss() }));
		expect(onAcknowledge).toHaveBeenCalledTimes(1);
	});

	test("shows a failed restore with revert and fingerprint warnings", () => {
		const view = render(
			<RestoreResultNotice
				notice={{ ...NOTICE, outcome: "failed", reverted: true, fingerprintMismatch: true, preRestoreBackup: null }}
				isAcknowledging={false}
				onAcknowledge={() => undefined}
			/>,
		);

		expect(view.getByText(m.admin_database_restore_result_failed_title())).toBeTruthy();
		expect(view.getByText(m.admin_database_restore_result_reverted())).toBeTruthy();
		expect(view.getByText(m.admin_database_restore_result_fingerprint_mismatch())).toBeTruthy();
		expect(view.queryByText(m.admin_database_restore_result_pre_backup({ fileName: "pre-restore.sqlite" }))).toBeNull();
		expect(view.getByRole("button", { name: m.admin_database_restore_result_dismiss() })).toBeTruthy();
	});
});
