import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The path field takes its accessible name from the picker purpose, not from its placeholder example. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PathPickerSearchForm } = await import("@/components/path-picker/path-picker-search-form");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("path picker search form", () => {
	test("the path field is labelled and submits the trimmed path", () => {
		const onNavigate = mock<(path: string) => void>();
		const view = render(<PathPickerSearchForm activePath="  /mnt/media/movies  " onNavigate={onNavigate} />);

		expect(view.getByLabelText("Select a path on the server")).toBeTruthy();
		fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);

		expect(onNavigate).toHaveBeenCalledTimes(1);
		expect(onNavigate).toHaveBeenCalledWith("/mnt/media/movies");
	});
});
