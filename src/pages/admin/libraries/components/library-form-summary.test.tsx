import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import { cleanup, render } from "@testing-library/react";

import { createPathField } from "@/pages/admin/libraries/components/library-constants";
import { LibraryFormSummary } from "@/pages/admin/libraries/components/library-form-summary";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

overwriteGetLocale(() => "en");

beforeAll(() => ensureDom());
afterEach(cleanup);
registerDomSuite();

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
