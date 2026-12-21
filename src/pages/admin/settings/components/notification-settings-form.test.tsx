import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { SystemSettingItemView } from "@reelvault/sdk";
import { cloneElement, type ReactElement, useState } from "react";

import {
	buildNotificationExtraValues,
	buildNotificationFormValues,
	buildNotificationSettingsPayload,
	hasNotificationChanges,
	hasNotificationExtraChanges,
	isValidNotificationWebhookUrl,
	NOTIFICATION_SETTING_KEYS,
	NOTIFICATION_WEBHOOK_URL_KEY,
	notificationSettingKeys,
	validateNotificationSettings,
} from "@/pages/admin/settings/components/notification-settings-form.utils";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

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

// The guard needs a router; capture the hasChanges it is fed instead — the
// real interception semantics are pinned in use-unsaved-changes-guard.real-router.test.tsx.
const guardHasChanges: boolean[] = [];
await mock.module("@/hooks/use-unsaved-changes-guard", () => ({
	useUnsavedChangesGuard: (hasChanges: boolean) => {
		guardHasChanges.push(hasChanges);

		return { leaveRequested: false, answerLeave: () => undefined };
	},
}));
await mock.module("@/components/unsaved-changes-dialog", () => ({ UnsavedChangesDialog: () => null }));

const { NotificationSettingsForm } = await import("@/pages/admin/settings/components/notification-settings-form");

function item(key: string, value: unknown, overrides: Partial<SystemSettingItemView> = {}): SystemSettingItemView {
	return { key, group: "system", type: typeof value, value, default: value, isCustom: false, ...overrides };
}

function notificationItems(): SystemSettingItemView[] {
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
		<NotificationSettingsForm items={notificationItems()} onSave={onSave} onResetKeys={onResetKeys} isSaving={false} isResetting={false} />,
	);
}

describe("notification settings form UI", () => {
	test("Save stays disabled until a setting actually changes", () => {
		const view = renderForm(
			() => Promise.resolve(),
			() => Promise.resolve(),
		);
		const save = () => view.getByRole("button", { name: m.common_save_changes() }) as HTMLButtonElement;

		expect(save().disabled).toBe(true);
		fireEvent.change(view.getByLabelText(m.admin_notifications_digest_window()), { target: { value: "30" } });
		expect(save().disabled).toBe(false);
	});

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

	test("a corrected field clears its error without resubmitting, and the error is described by the control", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const view = renderForm(onSave, () => Promise.resolve());
		const digest = view.getByLabelText(m.admin_notifications_digest_window()) as HTMLInputElement;

		fireEvent.change(digest, { target: { value: "" } });
		fireEvent.click(view.getByRole("button", { name: m.common_save_changes() }));

		const rangeText = m.admin_settings_number_range({ min: 0, max: 1440 });
		await waitFor(() => expect(view.getByText(rangeText)).toBeTruthy());
		expect(digest.getAttribute("aria-invalid")).toBe("true");
		expect(document.getElementById(digest.getAttribute("aria-describedby") ?? "")?.textContent).toBe(rangeText);
		expect(onSave).not.toHaveBeenCalled();

		fireEvent.change(digest, { target: { value: "30" } });
		expect(view.queryByText(rangeText)).toBeNull();
		expect(digest.getAttribute("aria-invalid")).toBe("false");
	});

	// Behavior change (R14-001): a server-side change no longer overwrites an
	// unsaved draft — the re-seed merges per field, so only untouched fields
	// adopt the new server value. This replaces the old pin that expected the
	// draft `30` to be discarded for the server's `45`.
	test("keeps a numeric draft while searching and across a server change, adopting untouched fields", () => {
		const view = renderForm(
			() => Promise.resolve(),
			() => Promise.resolve(),
		);
		const field = () => view.getByLabelText(m.admin_notifications_digest_window()) as HTMLInputElement;
		const limit = () => view.getByLabelText(m.admin_notifications_channel_limit()) as HTMLInputElement;

		fireEvent.change(field(), { target: { value: "30" } });
		expect(field().value).toBe("30");

		view.rerender(
			<NotificationSettingsForm
				items={notificationItems()}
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
				items={notificationItems().map((entry) => {
					if (entry.key === "notifications.digestWindowMinutes") return { ...entry, value: 45 };
					if (entry.key === "notifications.channelLimitPerHour") return { ...entry, value: 7 };

					return entry;
				})}
				onSave={() => Promise.resolve()}
				onResetKeys={() => Promise.resolve()}
				isSaving={false}
				isResetting={false}
				searchQuery="digest"
			/>,
		);
		// The edited digest draft survives; the untouched limit adopts `7`.
		expect(field().value).toBe("30");
		expect(limit().value).toBe("7");
	});

	test("a clean form adopts the new server values on a server change", () => {
		const view = renderForm(
			() => Promise.resolve(),
			() => Promise.resolve(),
		);
		const field = () => view.getByLabelText(m.admin_notifications_digest_window()) as HTMLInputElement;

		view.rerender(
			<NotificationSettingsForm
				items={notificationItems().map((entry) => (entry.key === "notifications.digestWindowMinutes" ? { ...entry, value: 45 } : entry))}
				onSave={() => Promise.resolve()}
				onResetKeys={() => Promise.resolve()}
				isSaving={false}
				isResetting={false}
			/>,
		);
		expect(field().value).toBe("45");
	});

	test("the unsaved-changes guard sees clean, then dirty, then clean again", async () => {
		const view = renderForm(
			() => Promise.resolve(),
			() => Promise.resolve(),
		);
		const digest = view.getByLabelText(m.admin_notifications_digest_window()) as HTMLInputElement;

		await waitFor(() => expect(guardHasChanges.at(-1)).toBe(false));
		fireEvent.change(digest, { target: { value: "30" } });
		await waitFor(() => expect(guardHasChanges.at(-1)).toBe(true));

		// Withdrawing the edit back to the server value clears the guard.
		fireEvent.change(digest, { target: { value: "0" } });
		await waitFor(() => expect(guardHasChanges.at(-1)).toBe(false));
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

	test("renders the other translated notification keys and saves their changes", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const items = [
			...notificationItems(),
			item("notifications.webhookUrl", "", { type: "string", default: "" }),
			item("notifications.pushEnabled", false, { type: "boolean", default: false }),
			item("notifications.webhookSecretEncrypted", "[REDACTED]", { type: "string", default: "" }),
			item("notifications.futureSecret", "hidden-value", { type: "string", default: "" }),
		];
		const view = render(
			<NotificationSettingsForm items={items} onSave={onSave} onResetKeys={() => Promise.resolve()} isSaving={false} isResetting={false} />,
		);

		expect(view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url())).toBeTruthy();
		expect(view.getByRole("switch", { name: m.admin_settings_label_push_enabled() })).toBeTruthy();
		expect(view.queryByLabelText(m.admin_settings_label_notifications_webhook_secret_encrypted())).toBeNull();
		expect(view.queryByDisplayValue("hidden-value")).toBeNull();

		fireEvent.change(view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()), {
			target: { value: "https://hooks.example/reelvault" },
		});
		fireEvent.click(view.getByRole("switch", { name: m.admin_settings_label_push_enabled() }));
		fireEvent.click(view.getByRole("button", { name: m.common_save_changes() }));

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				"notifications.webhookUrl": "https://hooks.example/reelvault",
				"notifications.pushEnabled": true,
			}),
		);
	});

	test("a section reset clears a stale invalid extra number field so the next edit can save", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const onResetKeys = mock((_keys: string[]) => Promise.resolve());
		const items = [
			...notificationItems(),
			item("notifications.webhookUrl", "", { type: "string", default: "" }),
			item("notifications.coalesceQuietWindowMs", 300000, { type: "number", default: 300000, min: 30000, max: 3600000 }),
		];
		const view = render(
			<NotificationSettingsForm items={items} onSave={onSave} onResetKeys={onResetKeys} isSaving={false} isResetting={false} />,
		);
		const save = () => view.getByRole("button", { name: m.common_save_changes() }) as HTMLButtonElement;
		const coalesce = view.getByLabelText(m.admin_settings_label_notifications_coalesce_quiet_window_ms()) as HTMLInputElement;

		fireEvent.focus(coalesce);
		fireEvent.change(coalesce, { target: { value: "1" } });
		fireEvent.blur(coalesce);
		expect(view.getByRole("alert")).toBeTruthy();
		expect(save().disabled).toBe(true);

		fireEvent.click(view.getByRole("button", { name: m.admin_settings_restore_section() }));
		fireEvent.click(view.getByRole("button", { name: m.admin_settings_restore_default() }));
		await waitFor(() => expect(onResetKeys).toHaveBeenCalled());

		fireEvent.change(view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()), {
			target: { value: "https://hooks.example/after-reset" },
		});
		await waitFor(() => expect(save().disabled).toBe(false));
		fireEvent.click(save());

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ "notifications.webhookUrl": "https://hooks.example/after-reset" }));
	});

	test("shows a redacted webhook URL read-only and never sends the masked value back", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const masked = "https://hooks.example.com/[REDACTED]";
		const items = [
			...notificationItems(),
			item("notifications.webhookUrl", masked, { type: "string", default: "" }),
			item("notifications.pushEnabled", false, { type: "boolean", default: false }),
		];
		const view = render(
			<NotificationSettingsForm items={items} onSave={onSave} onResetKeys={() => Promise.resolve()} isSaving={false} isResetting={false} />,
		);
		const save = () => view.getByRole("button", { name: m.common_save_changes() }) as HTMLButtonElement;
		const newUrl = view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()) as HTMLInputElement;

		expect(view.getByText(masked)).toBeTruthy();
		expect(view.queryByDisplayValue(masked)).toBeNull();
		expect(newUrl.value).toBe("");
		expect(save().disabled).toBe(true);

		fireEvent.click(view.getByRole("switch", { name: m.admin_settings_label_push_enabled() }));
		await waitFor(() => expect(save().disabled).toBe(false));
		fireEvent.click(save());

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ "notifications.pushEnabled": true }));
	});

	test("refuses a redacted or non-https replacement and saves a valid new https URL trimmed", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const items = [
			...notificationItems(),
			item("notifications.webhookUrl", "https://hooks.example.com/[REDACTED]", { type: "string", default: "" }),
		];
		const view = render(
			<NotificationSettingsForm items={items} onSave={onSave} onResetKeys={() => Promise.resolve()} isSaving={false} isResetting={false} />,
		);
		const save = () => view.getByRole("button", { name: m.common_save_changes() }) as HTMLButtonElement;
		const newUrl = view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()) as HTMLInputElement;

		fireEvent.change(newUrl, { target: { value: "https://other.example.com/[REDACTED]" } });
		expect(view.getByText(m.admin_settings_notifications_webhook_url_invalid())).toBeTruthy();
		expect(newUrl.getAttribute("aria-invalid")).toBe("true");
		expect(save().disabled).toBe(true);

		fireEvent.change(newUrl, { target: { value: "http://hooks.example.com/notify" } });
		expect(view.getByText(m.admin_settings_notifications_webhook_url_invalid())).toBeTruthy();
		expect(save().disabled).toBe(true);
		expect(onSave).not.toHaveBeenCalled();

		fireEvent.change(newUrl, { target: { value: "  https://hooks.example.com/new  " } });
		expect(view.queryByText(m.admin_settings_notifications_webhook_url_invalid())).toBeNull();
		await waitFor(() => expect(save().disabled).toBe(false));
		fireEvent.click(save());

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ "notifications.webhookUrl": "https://hooks.example.com/new" }));
	});

	test("clears a saved webhook draft even though the server echoes a masked URL", async () => {
		const onSave = mock((_updates: Record<string, unknown>) => Promise.resolve());
		const masked = "https://hooks.example.com/[REDACTED]";
		const renderFormWith = (value: string) =>
			render(
				<NotificationSettingsForm
					items={[...notificationItems(), item("notifications.webhookUrl", value, { type: "string", default: "", isCustom: true })]}
					onSave={onSave}
					onResetKeys={() => Promise.resolve()}
					isSaving={false}
					isResetting={false}
				/>,
			);
		const view = renderFormWith(masked);
		const save = () => view.getByRole("button", { name: m.common_save_changes() }) as HTMLButtonElement;
		const newUrl = view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()) as HTMLInputElement;

		fireEvent.change(newUrl, { target: { value: "https://hooks.example.com/new" } });
		await waitFor(() => expect(save().disabled).toBe(false));
		fireEvent.click(save());

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ "notifications.webhookUrl": "https://hooks.example.com/new" }));
		await waitFor(() => expect(newUrl.value).toBe(""));
		expect(save().disabled).toBe(true);

		const updatedMasked = "https://other.example.com/[REDACTED]";
		view.rerender(
			<NotificationSettingsForm
				items={[...notificationItems(), item("notifications.webhookUrl", updatedMasked, { type: "string", default: "", isCustom: true })]}
				onSave={onSave}
				onResetKeys={() => Promise.resolve()}
				isSaving={false}
				isResetting={false}
			/>,
		);
		await waitFor(() => expect(view.getByText(updatedMasked)).toBeTruthy());
		expect(view.queryByDisplayValue("https://hooks.example.com/new")).toBeNull();
		expect((view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()) as HTMLInputElement).value).toBe("");
		expect(save().disabled).toBe(true);
	});

	test("keeps a typed webhook replacement across a cancelled reset preview and clears it after the server reset", async () => {
		const onResetKeys = mock((_keys: string[]) => Promise.resolve());
		const masked = "https://hooks.example.com/[REDACTED]";
		const items = [...notificationItems(), item("notifications.webhookUrl", masked, { type: "string", default: "", isCustom: true })];
		const view = render(
			<NotificationSettingsForm
				items={items}
				onSave={() => Promise.resolve()}
				onResetKeys={onResetKeys}
				isSaving={false}
				isResetting={false}
			/>,
		);
		const newUrl = view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()) as HTMLInputElement;
		const reset = view.getByRole("button", {
			name: m.admin_settings_restore_default_for({ label: m.admin_settings_label_notifications_webhook_url() }),
		});

		fireEvent.change(newUrl, { target: { value: "https://hooks.example.com/new" } });
		fireEvent.click(reset);
		await waitFor(() => expect(onResetKeys).toHaveBeenCalledWith(["notifications.webhookUrl"]));

		// Cancelling the reset preview leaves the server item and the draft untouched.
		view.rerender(
			<NotificationSettingsForm
				items={items}
				onSave={() => Promise.resolve()}
				onResetKeys={onResetKeys}
				isSaving={false}
				isResetting={false}
			/>,
		);
		expect(newUrl.value).toBe("https://hooks.example.com/new");

		// Confirming returns the item to its default; the replacement draft clears.
		view.rerender(
			<NotificationSettingsForm
				items={[...notificationItems(), item("notifications.webhookUrl", "", { type: "string", default: "" })]}
				onSave={() => Promise.resolve()}
				onResetKeys={onResetKeys}
				isSaving={false}
				isResetting={false}
			/>,
		);
		await waitFor(() =>
			expect((view.getByLabelText(m.admin_settings_label_notifications_webhook_new_url()) as HTMLInputElement).value).toBe(""),
		);
		expect(view.queryByText(masked)).toBeNull();
		expect(view.getByRole("button", { name: m.common_save_changes() }).hasAttribute("disabled")).toBe(true);
	});
});

describe("notification-settings-form", () => {
	describe("notification settings admin form", () => {
		test("sends every changed delivery field in the server's key and value shape", () => {
			const items = notificationItems();
			const values = buildNotificationFormValues(items);
			values.notifications.disabledCategories = ["playback"];
			values.notifications.digestWindowMinutes = "45";
			values.notifications.quietHoursStart = "22:00";
			values.notifications.quietHoursEnd = "06:00";
			values.notifications.channelLimitPerHour = "12";

			expect(buildNotificationSettingsPayload(items, values)).toEqual({
				"notifications.disabledCategories": ["playback"],
				"notifications.digestWindowMinutes": 45,
				"notifications.quietHoursStart": "22:00",
				"notifications.quietHoursEnd": "06:00",
				"notifications.channelLimitPerHour": 12,
			});
		});

		test("sends an empty payload and drops security from a legacy disabled list when nothing changed", () => {
			const items = notificationItems();
			const values = buildNotificationFormValues(items);
			values.notifications.disabledCategories = ["security"];

			expect(buildNotificationSettingsPayload(items, values)).toEqual({});
		});

		test("rejects a malformed time and mismatched quiet-hour bounds", () => {
			const items = notificationItems();
			const values = buildNotificationFormValues(items);
			values.notifications.quietHoursStart = "25:00";
			values.notifications.quietHoursEnd = "6:00";

			expect(validateNotificationSettings(values, items)).toEqual({ quietHoursStart: true, quietHoursEnd: true });
		});

		test("rejects one-sided and equal quiet-hour times", () => {
			const items = notificationItems();
			const values = buildNotificationFormValues(items);
			values.notifications.quietHoursStart = "22:00";
			values.notifications.quietHoursEnd = "22:00";

			expect(validateNotificationSettings(values, items)).toEqual({ quietHoursPair: true });

			values.notifications.quietHoursEnd = "";
			expect(validateNotificationSettings(values, items)).toEqual({ quietHoursPair: true });
		});

		test("accepts empty quiet hours and rejects numbers beyond the server bounds", () => {
			const items = notificationItems();
			const values = buildNotificationFormValues(items);
			expect(validateNotificationSettings(values, items)).toEqual({});

			values.notifications.digestWindowMinutes = "1441";
			values.notifications.channelLimitPerHour = "-1";
			expect(validateNotificationSettings(values, items)).toEqual({
				digestWindowMinutes: true,
				channelLimitPerHour: true,
			});
		});

		test("hasNotificationChanges mirrors the merge equalities", () => {
			const items = notificationItems();
			const values = buildNotificationFormValues(items);

			expect(hasNotificationChanges(values, items)).toBe(false);

			values.notifications.channelLimitPerHour = "7";
			expect(hasNotificationChanges(values, items)).toBe(true);

			values.notifications.channelLimitPerHour = "0";
			values.notifications.disabledCategories = ["playback"];
			expect(hasNotificationChanges(values, items)).toBe(true);
		});

		test("reset targets only the notification settings keys", () => {
			const items = [...notificationItems(), item("ffmpeg.crf", 23)];

			expect(notificationSettingKeys(items)).toEqual([...NOTIFICATION_SETTING_KEYS]);
		});

		test("webhook URL values start blank, ignore the masked value and validate replacements", () => {
			const masked = "https://hooks.example.com/[REDACTED]";
			const webhook = item(NOTIFICATION_WEBHOOK_URL_KEY, masked, { type: "string", default: "" });
			const values = buildNotificationExtraValues([webhook]);

			expect(values).toEqual({ [NOTIFICATION_WEBHOOK_URL_KEY]: "" });
			expect(hasNotificationExtraChanges(values, [webhook])).toBe(false);
			expect(buildNotificationSettingsPayload([webhook], buildNotificationFormValues(notificationItems()), values)).toEqual({});

			values[NOTIFICATION_WEBHOOK_URL_KEY] = masked;
			expect(hasNotificationExtraChanges(values, [webhook])).toBe(false);

			values[NOTIFICATION_WEBHOOK_URL_KEY] = " https://hooks.example.com/new ";
			expect(hasNotificationExtraChanges(values, [webhook])).toBe(true);
			expect(buildNotificationSettingsPayload([webhook], buildNotificationFormValues(notificationItems()), values)).toEqual({
				[NOTIFICATION_WEBHOOK_URL_KEY]: "https://hooks.example.com/new",
			});

			expect(isValidNotificationWebhookUrl("")).toBe(true);
			expect(isValidNotificationWebhookUrl("https://hooks.example.com/new")).toBe(true);
			expect(isValidNotificationWebhookUrl("http://hooks.example.com/new")).toBe(false);
			expect(isValidNotificationWebhookUrl("https://other.example.com/[REDACTED]")).toBe(false);
		});
	});
});
