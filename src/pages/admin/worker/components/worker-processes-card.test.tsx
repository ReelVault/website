import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The processes expander is icon-only: it must name its action and report its state. */

ensureDom();
overwriteGetLocale(() => "en");

await mock.module("@/client/hooks/use-admin-processes", () => ({
	useAdminProcesses: () => ({
		data: {
			counts: { streaming: 1, background: 0, probe: 0, diagnostic: 0, total: 1 },
			processes: [{ pid: 42, purpose: "streaming", label: "ffmpeg transcode", startedAt: "2026-01-01T00:00:00Z", runtimeMs: 5_000 }],
		},
		isLoading: false,
		isError: false,
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { WorkerProcessesCard } = await import("@/pages/admin/worker/components/worker-processes-card");

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("worker processes expander accessible names", () => {
	test("collapsed it expands the list and reports expanded state pointing at the list", () => {
		const view = render(<WorkerProcessesCard autoRefresh={false} />);

		const toggle = view.getByRole("button", { name: "Expand details" });
		expect(toggle.getAttribute("aria-expanded")).toBe("false");
		expect(view.queryByText("ffmpeg transcode")).toBeNull();

		fireEvent.click(toggle);

		const expandedToggle = view.getByRole("button", { name: "Collapse details" });
		expect(expandedToggle.getAttribute("aria-expanded")).toBe("true");
		const controlsId = expandedToggle.getAttribute("aria-controls");
		expect(controlsId).not.toBeNull();
		expect(document.getElementById(controlsId ?? "")?.textContent).toContain("ffmpeg transcode");
	});
});
