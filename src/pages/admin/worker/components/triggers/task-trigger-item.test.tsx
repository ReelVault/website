import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { TaskTrigger } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The icon-only delete button must announce which trigger it deletes, not just carry a tooltip.
 * Identity is the parent's business: a trigger the server has not answered yet has no id,
 * and deleting it must not delete by `undefined`.
 */

ensureDom();
overwriteGetLocale(() => "en");

const DELETE_TRIGGER_NAME = /Delete trigger/;

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { TaskTriggerItem } = await import("@/pages/admin/worker/components/triggers/task-trigger-item");

afterEach(cleanup);
afterAll(() => {
	unregisterDom();
});

describe("task trigger item accessible names", () => {
	test("delete is named by the trigger description and fires the parent's delete", () => {
		let deletes = 0;
		const trigger: TaskTrigger = { id: "trigger-1", type: "daily", timeOfDay: "08:30" };
		const view = render(
			<TaskTriggerItem
				trigger={trigger}
				onDelete={() => {
					deletes += 1;
				}}
			/>,
		);

		expect(view.container.textContent).not.toContain("Runtime limit");
		const button = view.getByRole("button", { name: "Delete trigger Daily at 08:30" });
		expect(button.getAttribute("aria-label")).toBe("Delete trigger Daily at 08:30");
		expect(view.queryByRole("button", { name: "Delete trigger" })).toBeNull();

		fireEvent.click(button);
		expect(deletes).toBe(1);
	});

	test("a trigger without a server id renders and deletes without an id", () => {
		let deletes = 0;
		const trigger: TaskTrigger = { type: "interval", intervalMinutes: 30 };
		const view = render(
			<TaskTriggerItem
				trigger={trigger}
				onDelete={() => {
					deletes += 1;
				}}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: DELETE_TRIGGER_NAME }));
		expect(deletes).toBe(1);
	});
});
