import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

await mockRouter();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { LibraryHealthPanel } = await import("@/pages/admin/libraries/components/library-health-panel");

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("inline information", () => {
	test("library health renders inline with a labelled validate action and a close action", () => {
		const onValidate = mock();
		const onClose = mock();
		const view = render(
			<LibraryHealthPanel
				libraryName="Movies"
				health={{
					libraryId: "lib-1",
					lastScanAt: "2026-11-29T00:00:00.000Z",
					paths: [{ pathId: "path-1", path: "/media/movies", exists: true, isDirectory: true, watchStatus: "watching" }],
				}}
				isValidating={false}
				onValidate={onValidate}
				onClose={onClose}
			/>,
		);

		expect(view.getByText("Path health: Movies")).toBeTruthy();
		expect(view.getByText("/media/movies")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Validate paths" }));
		fireEvent.click(view.getByRole("button", { name: "Close" }));
		expect(onValidate).toHaveBeenCalledTimes(1);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(view.queryByRole("dialog")).toBeNull();
	});
});
