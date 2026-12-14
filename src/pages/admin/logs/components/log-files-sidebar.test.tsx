import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { LogFilesSidebar } from "./log-files-sidebar";

/** The journal-file type chips are one labelled group. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");

afterEach(() => cleanup());
afterAll(() => {
	unregisterDom();
});

describe("log files sidebar", () => {
	test("the file type group is named", () => {
		const view = render(
			<LogFilesSidebar
				files={[]}
				filteredFiles={[]}
				effectiveFileId=""
				fileTypeFilter="all"
				isLoadingFiles={false}
				isFullscreen={false}
				onSelectFile={() => undefined}
				onFilterChange={() => undefined}
				onRefetchFiles={() => undefined}
				onDeleteFile={() => undefined}
			/>,
		);

		expect(view.getByRole("group", { name: "File type" })).toBeTruthy();
	});
});
