import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { LibraryIconPanel } = await import("@/pages/admin/libraries/components/library-icon-picker");

afterEach(() => {
	cleanup();
});
afterAll(() => {
	unregisterDom();
});

function renderPanel(overrides: { selected?: string | null; canReset?: boolean } = {}) {
	const onSelect = mock<(value: string) => void>();
	const onReset = mock<() => void>();
	const view = render(
		<LibraryIconPanel
			selected={overrides.selected ?? null}
			onSelect={onSelect}
			onPickFile={mock<(file: File) => void>()}
			onReset={onReset}
			canReset={overrides.canReset ?? true}
			isUploading={false}
		/>,
	);
	return { view, onSelect, onReset };
}

describe("LibraryIconPanel", () => {
	test("the search box filters the grid by name and by keyword", () => {
		const { view } = renderPanel();
		const search = view.getByRole("searchbox", { name: "Search icons" });
		const grid = view.getByRole("group", { name: "Icon list" });
		const total = grid.querySelectorAll("button").length;
		expect(total).toBeGreaterThan(100);

		fireEvent.change(search, { target: { value: "gamepad" } });
		expect(grid.querySelectorAll("button").length).toBe(1);
		expect(view.getByRole("button", { name: "gamepad-2" })).toBeTruthy();

		fireEvent.change(search, { target: { value: "kids" } });
		expect(view.getByRole("button", { name: "baby" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "gamepad-2" })).toBeNull();

		fireEvent.change(search, { target: { value: "no-such-icon-xyz" } });
		expect(view.queryByRole("group", { name: "Icon list" })).toBeNull();
		expect(view.getByText("No icon matches the search.")).toBeTruthy();
	});

	test("selecting an icon reports its stored lucide value", () => {
		const { view, onSelect } = renderPanel();

		fireEvent.click(view.getByRole("button", { name: "film" }));

		expect(onSelect).toHaveBeenCalledWith("lucide:film");
	});

	test("the chosen icon is marked as pressed", () => {
		const { view } = renderPanel({ selected: "lucide:film" });

		expect(view.getByRole("button", { name: "film" }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByRole("button", { name: "tv" }).getAttribute("aria-pressed")).toBe("false");
	});

	test("Default resets the icon only when one is set", () => {
		const unset = renderPanel({ canReset: false });
		expect((unset.view.getByRole("button", { name: "Default" }) as HTMLButtonElement).disabled).toBe(true);
		cleanup();

		const set = renderPanel({ canReset: true });
		fireEvent.click(set.view.getByRole("button", { name: "Default" }));
		expect(set.onReset).toHaveBeenCalledTimes(1);
	});
});
