import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { cleanup, fireEvent, render } from "@testing-library/react";

import { libraryTypeLabel } from "@/pages/admin/libraries/components/library-card-utils";
import { LibraryTypeSelector } from "@/pages/admin/libraries/components/library-type-selector";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

overwriteGetLocale(() => "en");

const MOVIE_BUTTON = /Movies/;
const SERIES_BUTTON = /Series/;
const LOCAL_BUTTON = /Local videos/;
const LOCAL_NOTE = /Titles come from folder and file names/;

beforeAll(() => ensureDom());
afterEach(cleanup);
registerDomSuite();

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

describe("local-videos", () => {
	describe("local videos libraries", () => {
		test("the selector offers local videos with its explanatory note", () => {
			const view = render(<LibraryTypeSelector value="local_videos" onChange={() => undefined} />);

			expect(view.getByText("Local videos")).not.toBeNull();
			expect(view.getByText(LOCAL_NOTE)).not.toBeNull();
			expect(view.getByText("Selected")).not.toBeNull();
		});

		test("movies and TV labels are unchanged beside the new local label", () => {
			expect(libraryTypeLabel("movies")).toBe("Movies");
			expect(libraryTypeLabel("tv_shows")).toBe("Series");
			expect(libraryTypeLabel("local_videos")).toBe("Local videos");
		});
	});
});
