import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { SystemSettingItemView } from "@reelvault/sdk";
import { cloneElement, type ReactElement, useState } from "react";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The admin form saves the server keys and refuses invalid quiet-hour input before sending. */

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

const { NotificationSettingsForm } = await import("@/pages/admin/settings/components/notification-settings-form");

function item(key: string, value: unknown, overrides: Partial<SystemSettingItemView> = {}): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false, ...overrides };
}

function items(): SystemSettingItemView[] {
	return [
		item("notifications.disabledCategories", [], { type: "string_array", default: [] }),
		item("notifications.digestWindowMinutes", 0, { type: "number", default: 0, min: 0, max: 1440 }),
		item("notifications.quietHoursStart", "", { type: "string", default: "" }),
		item("notifications.quietHoursEnd", "", { type: "string", default: "" }),
		item("notifications.channelLimitPerHour", 0, { type: "number", default: 0, min: 0, max: 1000 }),
	];
}

afterEach(cleanup);

afterAll(() => {
	unregisterDom();
});

function renderForm(onSave: (updates: Record<string, unknown>) => Promise<unknown>, onResetKeys: (keys: string[]) => Promise<unknown>) {
	return render(
		<NotificationSettingsForm items={items()} onSave={onSave} onResetKeys={onResetKeys} isSaving={false} isResetting={false} />,
	);
}

describe("notification settings form UI", () => {
	test("saves the edited delivery settings", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const onResetKeys = mock((_keys: string[]) => Promise.resolve());
		const view = renderForm(onSave, onResetKeys);

		fireEvent.click(view.getByRole("switch", { name: m.admin_notifications_category_playback() }));
		fireEvent.change(view.getByLabelText(m.admin_notifications_digest_window()), { target: { value: "30" } });
		fireEvent.change(view.getByLabelText(m.admin_notifications_quiet_start()), { target: { value: "22:00" } });
		fireEvent.change(view.getByLabelText(m.admin_notifications_quiet_end()), { target: { value: "06:00" } });
		fireEvent.change(view.getByLabelText(m.admin_notifications_channel_limit()), { target: { value: "12" } });
		fireEvent.click(view.getByRole("button", { name: m.common_save_changes() }));

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				"notifications.disabledCategories": ["playback"],
				"notifications.digestWindowMinutes": 30,
				"notifications.quietHoursStart": "22:00",
				"notifications.quietHoursEnd": "06:00",
				"notifications.channelLimitPerHour": 12,
			}),
		);
		expect(onResetKeys).not.toHaveBeenCalled();
	});

	test("refuses an invalid time before saving", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const view = renderForm(onSave, () => Promise.resolve());

		fireEvent.change(view.getByLabelText(m.admin_notifications_quiet_start()), { target: { value: "25:00" } });
		fireEvent.click(view.getByRole("button", { name: m.common_save_changes() }));

		await waitFor(() => expect(view.getByText(m.admin_notifications_time_invalid())).toBeTruthy());
		expect(onSave).not.toHaveBeenCalled();
	});

	test("keeps a numeric draft while searching and re-seeds when the server value changes", () => {
		const view = renderForm(
			() => Promise.resolve(),
			() => Promise.resolve(),
		);
		const field = () => view.getByLabelText(m.admin_notifications_digest_window()) as HTMLInputElement;

		fireEvent.change(field(), { target: { value: "30" } });
		expect(field().value).toBe("30");

		view.rerender(
			<NotificationSettingsForm
				items={items()}
				onSave={() => Promise.resolve()}
				onResetKeys={() => Promise.resolve()}
				isSaving={false}
				isResetting={false}
				searchQuery="digest"
			/>,
		);
		expect(field().value).toBe("30");

		view.rerender(
			<NotificationSettingsForm
				items={items().map((entry) => (entry.key === "notifications.digestWindowMinutes" ? { ...entry, value: 45 } : entry))}
				onSave={() => Promise.resolve()}
				onResetKeys={() => Promise.resolve()}
				isSaving={false}
				isResetting={false}
				searchQuery="digest"
			/>,
		);
		expect(field().value).toBe("45");
	});

	test("reset confirms with the notification keys only", async () => {
		const onResetKeys = mock((_keys: string[]) => Promise.resolve());
		const view = renderForm(() => Promise.resolve(), onResetKeys);

		fireEvent.click(view.getByRole("button", { name: m.admin_settings_restore_section() }));
		fireEvent.click(view.getByRole("button", { name: m.admin_settings_restore_default() }));

		await waitFor(() =>
			expect(onResetKeys).toHaveBeenCalledWith([
				"notifications.disabledCategories",
				"notifications.digestWindowMinutes",
				"notifications.quietHoursStart",
				"notifications.quietHoursEnd",
				"notifications.channelLimitPerHour",
			]),
		);
	});
});
