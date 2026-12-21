import { afterEach, describe, expect, mock, test } from "bun:test";

import type { SystemSettingItemView } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { SettingField } from "./setting-field";

/**
 * The number/string-array drafts commit only on blur. A refreshed committed
 * value (the form merge adopting another admin's save while this field is
 * clean) must never remount away an uncommitted draft, and a clean blur
 * must adopt the latest prop instead of recommitting a stale draft.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

function item(key: string, value: unknown, overrides: Partial<SystemSettingItemView> = {}): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false, ...overrides };
}

function renderField(fieldItem: SystemSettingItemView, currentValue: unknown, onChange: (value: unknown) => void) {
	return render(<SettingField item={fieldItem} currentValue={currentValue} onChange={onChange} onResetSingle={() => undefined} />);
}

function rerenderField(
	view: ReturnType<typeof renderField>,
	fieldItem: SystemSettingItemView,
	currentValue: unknown,
	onChange: (value: unknown) => void,
) {
	view.rerender(<SettingField item={fieldItem} currentValue={currentValue} onChange={onChange} onResetSingle={() => undefined} />);
}

describe("SettingField number draft", () => {
	const numberItem = item("custom.limit", 5, { type: "number", min: 0, max: 100 });
	const limitLabel = m.admin_settings_unknown_setting_label({ key: "custom.limit" });

	test("an uncommitted draft survives a refreshed value and commits on blur", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(numberItem, 5, onChange);
		const input = view.getByLabelText(limitLabel) as HTMLInputElement;

		fireEvent.change(input, { target: { value: "12" } });
		rerenderField(view, numberItem, 20, onChange);
		expect(input.value).toBe("12");

		fireEvent.blur(input);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith(12);
	});

	test("a clean field adopts the refreshed value and its blur commits nothing", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(numberItem, 5, onChange);
		const input = view.getByLabelText(limitLabel) as HTMLInputElement;

		rerenderField(view, numberItem, 20, onChange);
		expect(input.value).toBe("20");

		fireEvent.blur(input);
		expect(onChange).not.toHaveBeenCalled();
	});

	test("a focused but untouched field adopts the refreshed value on blur without committing", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(numberItem, 5, onChange);
		const input = view.getByLabelText(limitLabel) as HTMLInputElement;

		fireEvent.focus(input);
		rerenderField(view, numberItem, 20, onChange);
		// Still focused: the refreshed prop is not adopted mid-focus.
		expect(input.value).toBe("5");

		fireEvent.blur(input);
		expect(input.value).toBe("20");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("SettingField string-array draft", () => {
	const arrayItem = item("custom.extensions", ["a"], { type: "string_array" });

	test("an uncommitted draft survives a refreshed value and commits parsed on blur", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(arrayItem, ["a"], onChange);
		const input = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.extensions" })) as HTMLInputElement;

		fireEvent.change(input, { target: { value: "a, b" } });
		rerenderField(view, arrayItem, ["x", "y"], onChange);
		expect(input.value).toBe("a, b");

		fireEvent.blur(input);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith(["a", "b"]);
	});

	test("a clean field adopts the refreshed value and its blur commits nothing", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(arrayItem, ["a"], onChange);
		const input = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.extensions" })) as HTMLInputElement;

		rerenderField(view, arrayItem, ["x", "y"], onChange);
		expect(input.value).toBe("x, y");

		fireEvent.blur(input);
		expect(onChange).not.toHaveBeenCalled();
	});

	test("a focused but untouched field adopts the refreshed value on blur without recommitting", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(arrayItem, ["a"], onChange);
		const input = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.extensions" })) as HTMLInputElement;

		fireEvent.focus(input);
		rerenderField(view, arrayItem, ["x"], onChange);
		expect(input.value).toBe("a");

		fireEvent.blur(input);
		expect(input.value).toBe("x");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("SettingField boolean", () => {
	test("the visible label is tied to the switch and clicking it toggles the value", () => {
		const onChange = mock((_value: unknown) => undefined);
		const view = renderField(item("custom.enabled", false), false, onChange);
		// The switch button carries the name; Base UI puts the given id on its
		// hidden input, which is the element the label's htmlFor resolves to.
		expect(view.getByRole("switch", { name: m.admin_settings_unknown_setting_label({ key: "custom.enabled" }) })).toBeTruthy();
		const label = view.getByText(m.admin_settings_unknown_setting_label({ key: "custom.enabled" })) as HTMLLabelElement;
		const labelledControl = label.htmlFor ? view.container.ownerDocument.getElementById(label.htmlFor) : null;

		expect(labelledControl).toBeTruthy();
		expect((labelledControl as HTMLInputElement | null)?.type).toBe("checkbox");

		fireEvent.click(label);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0]?.[0]).toBe(true);
	});
});
