import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";

import type { MaintenanceStatus } from "@reelvault/sdk/common";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The maintenance card renders translated stage labels from the server codes;
 * raw stage codes and English server sentences never reach the admin UI.
 */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const STAGE_CODE_TEXT = /settings\.plan/;

const { cleanup, render } = await import("@testing-library/react");
const { clearMaintenanceProgress, publishMaintenanceProgress } = await import("@/client/hooks/use-admin-maintenance");
const { default: MaintenanceProgressCard } = await import("@/components/providers/maintenance-progress-card");

function status(overrides: Partial<MaintenanceStatus> = {}): MaintenanceStatus {
	return {
		operationId: "operation-1",
		action: "update-install",
		stage: "downloading",
		at: "2026-12-01T10:00:00.000Z",
		completed: false,
		failed: false,
		...overrides,
	};
}

beforeEach(() => {
	clearMaintenanceProgress();
});

afterEach(() => {
	cleanup();
	clearMaintenanceProgress();
});

afterAll(() => {
	unregisterDom();
});

describe("maintenance progress card", () => {
	test("translates a known stage code and drops the raw English server sentence", () => {
		publishMaintenanceProgress(status({ action: "settings-import", stage: "settings.plan", message: "3 setting(s) to change" }));
		const view = render(<MaintenanceProgressCard />);

		expect(view.getByText("Planning settings changes")).toBeTruthy();
		expect(view.queryByText(STAGE_CODE_TEXT)).toBeNull();
		expect(view.container.textContent).not.toContain("3 setting(s) to change");
	});

	test("an unknown stage code shows the safe translated fallback, not the code or the server message", () => {
		publishMaintenanceProgress(status({ action: "database-restore", stage: "restore.future_step", message: "Restoring some files" }));
		const view = render(<MaintenanceProgressCard />);

		expect(view.getByText(m.components_unknown_reason())).toBeTruthy();
		expect(view.container.textContent).not.toContain("restore.future_step");
		expect(view.container.textContent).not.toContain("Restoring some files");
	});

	test("a failure stage keeps a code-valued detail translated", () => {
		publishMaintenanceProgress(status({ stage: "failed", message: "update.install_failed", failed: true, completed: false }));
		const view = render(<MaintenanceProgressCard />);

		expect(view.container.textContent).toContain(`${m.maintenance_progress_failed()} — ${m.update_install_failed()}`);
		expect(view.container.textContent).not.toContain("update.install_failed");
	});
});
