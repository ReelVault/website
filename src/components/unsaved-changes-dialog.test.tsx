import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { UnsavedChangesDialog } = await import("@/components/unsaved-changes-dialog");

afterEach(cleanup);
registerDomSuite();

describe("UnsavedChangesDialog", () => {
	test("stays closed without rendering, and the open dialog answers stay or leave", async () => {
		const onAnswer = mock((_leave: boolean) => undefined);
		const view = render(<UnsavedChangesDialog open={false} onAnswer={onAnswer} />);
		expect(view.queryByText("Unsaved changes")).toBeNull();
		expect(onAnswer).not.toHaveBeenCalled();

		view.rerender(<UnsavedChangesDialog open onAnswer={onAnswer} />);
		await waitFor(() => expect(view.getByText("Unsaved changes")).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: "Stay" }));
		expect(onAnswer).toHaveBeenCalledWith(false);

		fireEvent.click(view.getByRole("button", { name: "Leave" }));
		expect(onAnswer).toHaveBeenCalledWith(true);
	});
});
