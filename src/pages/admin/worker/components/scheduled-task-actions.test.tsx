import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Every scheduled-task card repeats the same actions; each must announce the
 * displayed task title, and the payload field must carry a real label.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { ScheduledTaskActions } = await import("@/pages/admin/worker/components/scheduled-task-actions");

const noop = () => undefined;
const TASK = "Nightly scan";

function renderActions(options: { scheduleEnabled?: boolean; isRunning?: boolean } = {}) {
	return render(
		<ScheduledTaskActions
			taskId="nightly-scan"
			taskName={TASK}
			isRunning={options.isRunning ?? false}
			isQueued={false}
			isBusy={false}
			onConfigureTriggers={noop}
			onRunTask={noop}
			onCancelTask={noop}
			scheduleEnabled={options.scheduleEnabled ?? true}
			onToggleSchedule={noop}
		/>,
	);
}

afterEach(cleanup);
afterAll(() => {
	unregisterDom();
});

describe("scheduled task actions accessible names", () => {
	test("idle actions are named by the task, without generic names", () => {
		const view = renderActions();

		expect(view.getByRole("button", { name: `Pause task “${TASK}”` })).toBeTruthy();
		expect(view.getByRole("button", { name: `Edit schedule for task “${TASK}”` })).toBeTruthy();
		expect(view.getByRole("button", { name: `Run task “${TASK}” with a payload` })).toBeTruthy();
		expect(view.getByRole("button", { name: `Run task “${TASK}”` })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Pause" })).toBeNull();
		expect(view.queryByRole("button", { name: "Schedule" })).toBeNull();
		expect(view.queryByRole("button", { name: "Run" })).toBeNull();
		expect(view.queryByRole("button", { name: "Run with payload…" })).toBeNull();
	});

	test("a paused schedule offers resume, and a running task offers stop, both named", () => {
		const view = renderActions({ scheduleEnabled: false, isRunning: true });

		expect(view.getByRole("button", { name: `Resume task “${TASK}”` })).toBeTruthy();
		expect(view.getByRole("button", { name: `Stop task “${TASK}”` })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Resume" })).toBeNull();
		expect(view.queryByRole("button", { name: "Stop" })).toBeNull();
	});

	test("the payload field is labelled and its error is tied to the field", () => {
		const view = renderActions();

		fireEvent.click(view.getByRole("button", { name: `Run task “${TASK}” with a payload` }));

		const field = view.getByLabelText(`Run “${TASK}” with a payload`) as HTMLTextAreaElement;
		expect(field.getAttribute("aria-describedby")).toBeNull();

		fireEvent.change(field, { target: { value: "not json" } });
		const runButtons = view.getAllByRole("button", { name: `Run task “${TASK}”` });
		fireEvent.click(runButtons[runButtons.length - 1] as HTMLElement);

		const alert = view.getByRole("alert");
		expect(alert.textContent).toBe("Enter valid JSON.");
		expect(field.getAttribute("aria-invalid")).toBe("true");
		expect(field.getAttribute("aria-describedby")).toBe(alert.id);
		expect(alert.id).not.toBe("");
	});
});
