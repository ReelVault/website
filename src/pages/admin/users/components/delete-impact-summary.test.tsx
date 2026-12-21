import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Delete impact preview states: loading, server counts and retryable failure. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { DeleteImpactSummary } = await import("@/pages/admin/users/components/delete-impact-summary");

const IMPACT = { dryRun: true as const, profiles: 4, sessions: 5, files: 6, pluginRefusals: 1 };

afterEach(cleanup);
registerDomSuite();

describe("DeleteImpactSummary", () => {
	test("shows a loading status while the preview is fetched", () => {
		const view = render(<DeleteImpactSummary impact={undefined} isLoading />);

		expect(view.getByRole("status").textContent).toContain(m.admin_users_delete_preview_loading());
	});

	test("renders the dry-run counts and warns about plugin refusals", () => {
		const view = render(<DeleteImpactSummary impact={IMPACT} isLoading={false} />);

		expect(view.getByText(m.admin_users_delete_preview_title())).toBeTruthy();
		for (const label of [
			m.admin_users_delete_preview_profiles(),
			m.admin_users_delete_preview_sessions(),
			m.admin_users_delete_preview_files(),
			m.admin_users_delete_preview_plugin_refusals(),
		]) {
			expect(view.getByText(label)).toBeTruthy();
		}
		for (const count of ["4", "5", "6", "1"]) {
			expect(view.getByText(count)).toBeTruthy();
		}
		expect(view.getByText(m.admin_users_delete_preview_plugin_refusal_warning())).toBeTruthy();
	});

	test("shows a retryable error instead of counts when the preview fails", () => {
		const onRetry = mock(() => undefined);
		const view = render(<DeleteImpactSummary impact={undefined} isLoading={false} error={new Error("offline")} onRetry={onRetry} />);

		expect(view.getByRole("alert").textContent).toContain(m.admin_users_delete_preview_failed());
		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		expect(onRetry).toHaveBeenCalledTimes(1);
	});
});
