import { afterEach, describe, expect, mock, test } from "bun:test";

import type { SystemSettingItemView } from "@reelvault/sdk";
import { cloneElement, type ReactElement, useState } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A server-side settings change (e.g. another admin saved) must re-seed only
 * the fields the user has not edited; unsaved edits survive the refresh.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

interface ConfirmProps {
	trigger: ReactElement<{ onClick?: () => void }>;
	onConfirm: () => unknown;
	confirmLabel: string;
}

function MockConfirmAction({ trigger, onConfirm, confirmLabel }: ConfirmProps) {
	const [open, setOpen] = useState(false);

	return (
		<div>
			{cloneElement(trigger, { onClick: () => setOpen(true) })}
			{open ? (
				<button type="button" onClick={() => onConfirm()}>
					{confirmLabel}
				</button>
			) : null}
		</div>
	);
}

await mock.module("@/components/confirm-action", () => ({ ConfirmAction: MockConfirmAction }));
await mock.module("@/hooks/use-unsaved-changes-guard", () => ({
	useUnsavedChangesGuard: () => ({ leaveRequested: false, answerLeave: () => undefined }),
}));
await mock.module("@/components/unsaved-changes-dialog", () => ({ UnsavedChangesDialog: () => null }));

const { SettingsGroupView } = await import("@/pages/admin/settings/components/settings-group-view");

function item(key: string, value: unknown, overrides: Partial<SystemSettingItemView> = {}): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false, ...overrides };
}

function groupItems(greeting: string, enabled: boolean): SystemSettingItemView[] {
	return [item("fixture.greeting", greeting, { type: "string" }), item("fixture.enabled", enabled, { type: "boolean" })];
}

function renderGroup(items: SystemSettingItemView[]) {
	return render(
		<SettingsGroupView
			items={items}
			onSave={() => Promise.resolve()}
			onResetKeys={() => Promise.resolve()}
			isSaving={false}
			isResetting={false}
		/>,
	);
}

function rerenderGroup(view: ReturnType<typeof renderGroup>, items: SystemSettingItemView[]) {
	view.rerender(
		<SettingsGroupView
			items={items}
			onSave={() => Promise.resolve()}
			onResetKeys={() => Promise.resolve()}
			isSaving={false}
			isResetting={false}
		/>,
	);
}

afterEach(cleanup);
registerDomSuite(() => mock.restore());

describe("SettingsGroupView server re-seed", () => {
	test("keeps an unsaved edit while untouched fields adopt the new server values", async () => {
		const view = renderGroup(groupItems("hello", true));
		const greeting = () => view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "fixture.greeting" })) as HTMLInputElement;
		const enabled = () => view.getByRole("switch", { name: m.admin_settings_unknown_setting_label({ key: "fixture.enabled" }) });

		fireEvent.change(greeting(), { target: { value: "my draft" } });
		expect(greeting().value).toBe("my draft");

		rerenderGroup(view, groupItems("changed elsewhere", false));

		await waitFor(() => expect(enabled().getAttribute("aria-checked")).toBe("false"));
		expect(greeting().value).toBe("my draft");
	});

	test("adopts every new server value while the form is clean", async () => {
		const view = renderGroup(groupItems("hello", true));
		const greeting = () => view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "fixture.greeting" })) as HTMLInputElement;

		rerenderGroup(view, groupItems("changed elsewhere", false));

		await waitFor(() => expect(greeting().value).toBe("changed elsewhere"));
		expect(
			view.getByRole("switch", { name: m.admin_settings_unknown_setting_label({ key: "fixture.enabled" }) }).getAttribute("aria-checked"),
		).toBe("false");
	});

	test("an out-of-range number draft blocks saving the section until it is fixed", () => {
		const items = [item("fixture.greeting", "hello", { type: "string" }), item("custom.limit", 5, { type: "number", min: 0, max: 100 })];
		const view = renderGroup(items);
		const save = () => view.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;
		const limit = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.limit" })) as HTMLInputElement;

		fireEvent.change(view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "fixture.greeting" })), {
			target: { value: "draft" },
		});
		expect(save().disabled).toBe(false);

		fireEvent.focus(limit);
		fireEvent.change(limit, { target: { value: "150" } });
		fireEvent.blur(limit);
		expect(view.getByRole("alert").textContent).toContain("100");
		expect(save().disabled).toBe(true);

		fireEvent.focus(limit);
		fireEvent.change(limit, { target: { value: "50" } });
		fireEvent.blur(limit);
		expect(view.queryByRole("alert")).toBeNull();
		expect(save().disabled).toBe(false);
	});

	test("a server re-seed clears a stale invalid number draft once the field is clean", () => {
		const items = [item("fixture.greeting", "hello", { type: "string" }), item("custom.limit", 5, { type: "number", min: 0, max: 100 })];
		const view = renderGroup(items);
		const save = () => view.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;
		const limit = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.limit" })) as HTMLInputElement;

		fireEvent.focus(limit);
		fireEvent.change(limit, { target: { value: "150" } });
		fireEvent.blur(limit);
		expect(view.getByRole("alert")).toBeTruthy();
		expect(save().disabled).toBe(true);

		rerenderGroup(view, [
			item("fixture.greeting", "hello", { type: "string" }),
			item("custom.limit", 7, { type: "number", min: 0, max: 100 }),
		]);

		expect(view.queryByRole("alert")).toBeNull();
		expect(limit.value).toBe("7");
	});

	test("resetting a section clears a stale invalid number field", () => {
		const items = [item("custom.limit", 5, { type: "number", min: 0, max: 100 })];
		const view = renderGroup(items);
		const limit = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.limit" })) as HTMLInputElement;

		fireEvent.focus(limit);
		fireEvent.change(limit, { target: { value: "150" } });
		fireEvent.blur(limit);
		expect(view.getByRole("alert")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Restore this section's defaults" }));
		fireEvent.click(view.getByRole("button", { name: "Restore defaults" }));

		expect(view.queryByRole("alert")).toBeNull();
	});

	test("the backup upload cap uses the server's 1 MiB-16 GiB range and blocks out-of-range values", () => {
		const min = 1_048_576;
		const max = 17_179_869_184;
		const items = [item("system.database.backupUploadMaxBytes", 2 * 1024 ** 3, { type: "number", min, max })];
		const view = renderGroup(items);
		const input = view.getByLabelText(
			m.admin_settings_unknown_setting_label({ key: "system.database.backupUploadMaxBytes" }),
		) as HTMLInputElement;
		const save = () => view.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;

		fireEvent.focus(input);
		fireEvent.change(input, { target: { value: String(max + 1) } });
		fireEvent.blur(input);

		expect(view.getByRole("alert").textContent).toContain("17179869184");
		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(save().disabled).toBe(true);

		fireEvent.change(view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "system.database.backupUploadMaxBytes" })), {
			target: { value: "2147483648" },
		});
		fireEvent.focus(input);
		fireEvent.change(input, { target: { value: "4294967296" } });
		fireEvent.blur(input);
		expect(view.queryByRole("alert")).toBeNull();
		expect(save().disabled).toBe(false);
	});

	test("an invalid field unmounting clears its entry from the invalid set", async () => {
		const items = [item("fixture.greeting", "hello", { type: "string" }), item("custom.limit", 5, { type: "number", min: 0, max: 100 })];
		const view = renderGroup(items);
		const limit = view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.limit" })) as HTMLInputElement;
		const save = () => view.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;

		fireEvent.change(view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "fixture.greeting" })), {
			target: { value: "draft" },
		});
		fireEvent.focus(limit);
		fireEvent.change(limit, { target: { value: "150" } });
		fireEvent.blur(limit);
		expect(save().disabled).toBe(true);

		// Remove the invalid field, then add it back; no stale invalid entry may block Save.
		view.rerender(
			<SettingsGroupView
				items={[item("fixture.greeting", "hello", { type: "string" })]}
				onSave={() => Promise.resolve()}
				onResetKeys={() => Promise.resolve()}
				isSaving={false}
				isResetting={false}
			/>,
		);
		rerenderGroup(view, [
			item("fixture.greeting", "hello", { type: "string" }),
			item("custom.limit", 5, { type: "number", min: 0, max: 100 }),
		]);
		fireEvent.change(view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "fixture.greeting" })), {
			target: { value: "after" },
		});
		await waitFor(() => expect(save().disabled).toBe(false));
	});
});
