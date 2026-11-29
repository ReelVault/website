import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { createPathField } from "@/pages/admin/libraries/components/library-constants";
import { LibraryFormSummary } from "@/pages/admin/libraries/components/library-form-summary";
import { LibraryPathsSection } from "@/pages/admin/libraries/components/library-paths-section";
import { LibraryTypeSelector } from "@/pages/admin/libraries/components/library-type-selector";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The library form sections share one structure, a compact type choice and a
 * path list that sorts client-side without changing any path values. */

overwriteGetLocale(() => "en");

const MOVIE_BUTTON = /Movies/;
const SERIES_BUTTON = /Series/;
const LOCAL_BUTTON = /Local videos/;

beforeAll(() => ensureDom());
afterEach(cleanup);
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

describe("library type selector", () => {
	test("shows three compact choices with the current one pressed", () => {
		const onChange = mock<(type: LibraryWithRelations["type"]) => void>();
		const view = render(<LibraryTypeSelector value="movies" onChange={onChange} />);
		const buttons = [MOVIE_BUTTON, SERIES_BUTTON, LOCAL_BUTTON].map((name) => view.getByRole("button", { name }));

		expect(buttons[0]?.getAttribute("aria-pressed")).toBe("true");
		expect(buttons[1]?.getAttribute("aria-pressed")).toBe("false");
		expect(view.getByText("Feature-length and short film catalog.")).toBeTruthy();
		expect(view.container.textContent).not.toContain("TV program collections");

		fireEvent.click(buttons[1] as HTMLElement);
		expect(onChange).toHaveBeenCalledWith("tv_shows");
	});
});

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

	test("empty paths show validation after interaction", () => {
		const view = render(<LibraryPathsSection paths={[createPathField("")]} onChange={() => undefined} idPrefix="test" showValidation />);

		expect(view.getByText("Enter a server path for this directory")).toBeTruthy();
		expect((view.getByLabelText("Directory path 1") as HTMLInputElement).getAttribute("aria-invalid")).toBe("true");
	});
});

describe("library form summary", () => {
	test("lists missing requirements before the form is valid", () => {
		const view = render(<LibraryFormSummary name="" type="movies" paths={[createPathField("")]} />);

		expect(view.getByText("Enter a library name")).toBeTruthy();
		expect(view.getByText("Add at least one server path")).toBeTruthy();
		expect(view.getByText("None")).toBeTruthy();
		expect(view.getByText("0")).toBeTruthy();
	});

	test("shows the chosen name, type and path count once valid", () => {
		const view = render(
			<LibraryFormSummary name="  Films  " type="local_videos" paths={[createPathField("/media/films"), createPathField("")]} />,
		);

		expect(view.getByText("Films")).toBeTruthy();
		expect(view.getByText("Local videos")).toBeTruthy();
		expect(view.getByText("1")).toBeTruthy();
		const pathCheck = view.getByText("Add at least one server path").closest("li");
		expect(pathCheck?.className).toContain("text-muted-foreground");
	});
});
