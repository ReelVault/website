import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import { cleanup, fireEvent, render } from "@testing-library/react";

import { createPathField } from "@/pages/admin/libraries/components/library-constants";
import { LibraryPathsSection } from "@/pages/admin/libraries/components/library-paths-section";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The library form sections share one structure, a compact type choice and a
 * path list that sorts client-side without changing any path values. */

overwriteGetLocale(() => "en");

const DIRECTORY_PATH_LABEL = /Directory path/;

beforeAll(() => ensureDom());
afterEach(cleanup);
registerDomSuite();

describe("library source paths section", () => {
	test("the Sort A–Z action reorders fields and keeps values and modes", () => {
		const first = createPathField("/media/zeta");
		const second = createPathField("/media/alpha", "sidecar");
		const paths = [first, second];
		let next: typeof paths | undefined;
		const view = render(
			<LibraryPathsSection
				paths={paths}
				onChange={(updater) => {
					next = updater(paths);
				}}
				idPrefix="test"
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Sort A–Z" }));

		expect(next?.map((path) => path.value)).toEqual(["/media/alpha", "/media/zeta"]);
		expect(next?.map((path) => path.id)).toEqual([second.id, first.id]);
		expect(next?.map((path) => path.metadataStorageMode)).toEqual(["sidecar", undefined]);
	});

	test("the sort action is disabled with only one path", () => {
		const view = render(<LibraryPathsSection paths={[createPathField("/media/only")]} onChange={() => undefined} idPrefix="test" />);

		expect((view.getByRole("button", { name: "Sort A–Z" }) as HTMLButtonElement).disabled).toBe(true);
	});

	test("path rows stay optional to native validation because at least one path in the list is required", () => {
		const view = render(
			<LibraryPathsSection paths={[createPathField("/media/films"), createPathField("")]} onChange={() => undefined} idPrefix="test" />,
		);

		const [first, second] = view.getAllByLabelText(DIRECTORY_PATH_LABEL) as HTMLInputElement[];
		expect(first?.hasAttribute("required")).toBe(false);
		expect(second?.hasAttribute("required")).toBe(false);
	});

	test("empty paths show validation after interaction", () => {
		const view = render(<LibraryPathsSection paths={[createPathField("")]} onChange={() => undefined} idPrefix="test" showValidation />);

		expect(view.getByText("Enter a server path for this directory")).toBeTruthy();
		expect((view.getByLabelText("Directory path 1") as HTMLInputElement).getAttribute("aria-invalid")).toBe("true");
	});
});
