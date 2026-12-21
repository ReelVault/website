import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import { LogViewerControls } from "./log-viewer-controls";

/** Both toggle groups carry a group name; the "all" level uses the localized word like every other filter. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");

afterEach(() => cleanup());
afterAll(() => {
	unregisterDom();
});

describe("log viewer controls", () => {
	test("the view-mode and level groups are named, and the all level is localized", () => {
		const view = render(
			<LogViewerControls
				searchQuery=""
				onSearchChange={() => undefined}
				viewMode="formatted"
				onViewModeChange={() => undefined}
				selectedLevel="all"
				onLevelChange={() => undefined}
				moduleFilter=""
				onModuleChange={() => undefined}
				excludeQuery=""
				onExcludeChange={() => undefined}
				fromDate=""
				onFromChange={() => undefined}
				toDate=""
				onToChange={() => undefined}
			/>,
		);

		expect(view.getByRole("group", { name: "View mode" })).toBeTruthy();
		const levels = view.getByRole("group", { name: "Log level" });
		expect(levels).toBeTruthy();
		expect(view.getByRole("button", { name: "All" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "all" })).toBeNull();
	});
});
