import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { TaskTrigger } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

// The Base UI select does not commit in this DOM harness; drive its
// onValueChange through explicit buttons (same approach as other suites).
function MockSelect({ onValueChange, children }: { value: string; onValueChange: (value: string | null) => void; children?: ReactNode }) {
	return (
		<div>
			{children}
			<button type="button" onClick={() => onValueChange("weekly")}>
				Choose weekly
			</button>
			<button type="button" onClick={() => onValueChange("interval")}>
				Choose interval
			</button>
		</div>
	);
}

function MockSelectContent({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function MockSelectItem({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function MockSelectTrigger({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function MockSelectValue() {
	return null;
}

const TIME_LABEL = /Time \(HH:MM\)/;
const RUN_TIME_LABEL = /Run time/;
const INTERVAL_LABEL = /Interval \(hours\)/;
const TIMEOUT_LABEL = /Timeout \(optional, min\)/;
const noop = () => undefined;

await mock.module("@/components/ui/select", () => ({
	Select: MockSelect,
	SelectContent: MockSelectContent,
	SelectItem: MockSelectItem,
	SelectTrigger: MockSelectTrigger,
	SelectValue: MockSelectValue,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { TaskTriggerForm } = await import("@/pages/admin/worker/components/triggers/task-trigger-form");

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("task trigger form payload", () => {
	test("serializes a daily trigger with only supported fields and no runtime limit control", () => {
		const added: TaskTrigger[] = [];
		const view = render(<TaskTriggerForm onAdd={(trigger) => added.push(trigger)} onCancel={noop} />);

		expect(view.queryByLabelText(TIMEOUT_LABEL)).toBeNull();
		expect(view.queryByPlaceholderText("No limit")).toBeNull();

		fireEvent.change(view.getByLabelText(TIME_LABEL), { target: { value: "04:30" } });
		fireEvent.click(view.getByRole("button", { name: "Add rule" }));

		expect(added).toEqual([{ type: "daily", timeOfDay: "04:30" }]);
		expect(added[0] && Object.keys(added[0]).toSorted()).toEqual(["timeOfDay", "type"]);
	});

	test("serializes weekly and interval triggers with only their supported fields", () => {
		const added: TaskTrigger[] = [];
		const view = render(<TaskTriggerForm onAdd={(trigger) => added.push(trigger)} onCancel={noop} />);

		fireEvent.click(view.getByRole("button", { name: "Choose weekly" }));
		// Monday (value 1) is the default day; the time field is shared state.
		fireEvent.change(view.getByLabelText(RUN_TIME_LABEL), { target: { value: "05:15" } });
		fireEvent.click(view.getByRole("button", { name: "Add rule" }));
		expect(added).toEqual([{ type: "weekly", timeOfDay: "05:15", dayOfWeek: 1 }]);

		cleanup();
		const intervalView = render(<TaskTriggerForm onAdd={(trigger) => added.push(trigger)} onCancel={noop} />);
		fireEvent.click(intervalView.getByRole("button", { name: "Choose interval" }));
		fireEvent.change(intervalView.getByLabelText(INTERVAL_LABEL), { target: { value: "6" } });
		fireEvent.click(intervalView.getByRole("button", { name: "Add rule" }));
		expect(added[1]).toEqual({ type: "interval", intervalMinutes: 360 });
	});
});
