import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { TaskTrigger } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The icon-only delete button must announce which trigger it deletes, not just carry a tooltip. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { TaskTriggerItem } = await import("@/pages/admin/worker/components/triggers/task-trigger-item");

afterEach(cleanup);
afterAll(() => {
	unregisterDom();
});

describe("task trigger item accessible names", () => {
	test("delete is named by the trigger description and still deletes by id", () => {
		const deleted: string[] = [];
		const trigger: TaskTrigger = { id: "trigger-1", type: "daily", timeOfDay: "08:30" };
		const view = render(
			<TaskTriggerItem
				trigger={trigger}
				onDelete={(id) => {
					deleted.push(id);
				}}
			/>,
		);

		const button = view.getByRole("button", { name: "Delete trigger Daily at 08:30" });
		expect(button.getAttribute("aria-label")).toBe("Delete trigger Daily at 08:30");
		expect(view.queryByRole("button", { name: "Delete trigger" })).toBeNull();

		fireEvent.click(button);
		expect(deleted).toEqual(["trigger-1"]);
	});
});
