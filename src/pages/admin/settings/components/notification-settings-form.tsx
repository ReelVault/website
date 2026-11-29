import type { SystemSettingItemView } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { Check, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { MUTABLE_NOTIFICATION_CATEGORIES, type MutableNotificationCategory } from "@/utils/notification-preferences";
import { buildInitial, readItemValue, settingsRevision } from "./settings-group-view";

export const NOTIFICATION_SETTING_KEYS = [
	"notifications.disabledCategories",
	"notifications.digestWindowMinutes",
	"notifications.quietHoursStart",
	"notifications.quietHoursEnd",
	"notifications.channelLimitPerHour",
] as const;

type NotificationSettingKey = (typeof NOTIFICATION_SETTING_KEYS)[number];

export interface NotificationFormValues {
	notifications: {
		disabledCategories: string[];
		digestWindowMinutes: string;
		quietHoursStart: string;
		quietHoursEnd: string;
		channelLimitPerHour: string;
	};
}

type NotificationField = keyof NotificationFormValues["notifications"];
export type NotificationSettingErrors = Partial<Record<NotificationField | "quietHoursPair", true>>;

/** Server-defined limits: `HH:MM` in server local time, or empty when quiet hours are off. */
export const NOTIFICATION_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function asString(value: unknown): string {
	return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

/** Seeds text drafts for numbers so the form can reject a bad input without committing it. */
export function buildNotificationFormValues(items: readonly SystemSettingItemView[]): NotificationFormValues {
	const values = buildInitial([...items]);
	const read = (field: NotificationField): unknown => readItemValue(values, `notifications.${field}`);
	const categories = read("disabledCategories");

	return {
		notifications: {
			disabledCategories: Array.isArray(categories) ? categories.map((category) => String(category)) : [],
			digestWindowMinutes: asString(read("digestWindowMinutes")),
			quietHoursStart: asString(read("quietHoursStart")),
			quietHoursEnd: asString(read("quietHoursEnd")),
			channelLimitPerHour: asString(read("channelLimitPerHour")),
		},
	};
}

export function notificationSettingBounds(
	items: readonly SystemSettingItemView[],
	field: "digestWindowMinutes" | "channelLimitPerHour",
): { min: number; max: number } {
	const item = items.find((candidate) => candidate.key === `notifications.${field}`);

	return {
		min: typeof item?.min === "number" ? item.min : 0,
		max: typeof item?.max === "number" ? item.max : Number.MAX_SAFE_INTEGER,
	};
}

/** Mirrors the server's per-key ranges and the quiet-hours cross-field rule. */
export function validateNotificationSettings(
	values: NotificationFormValues,
	items: readonly SystemSettingItemView[],
): NotificationSettingErrors {
	const errors: NotificationSettingErrors = {};
	for (const field of ["digestWindowMinutes", "channelLimitPerHour"] as const) {
		const draft = values.notifications[field].trim();
		const { min, max } = notificationSettingBounds(items, field);
		const parsed = Number(draft);
		if (draft === "" || !Number.isFinite(parsed) || parsed < min || parsed > max) errors[field] = true;
	}

	const start = values.notifications.quietHoursStart.trim();
	const end = values.notifications.quietHoursEnd.trim();
	if (start !== "" && !NOTIFICATION_TIME_PATTERN.test(start)) errors.quietHoursStart = true;
	if (end !== "" && !NOTIFICATION_TIME_PATTERN.test(end)) errors.quietHoursEnd = true;
	if ((start === "") !== (end === "") || (start !== "" && end !== "" && start === end)) errors.quietHoursPair = true;

	return errors;
}

/** Sends only changed fields; security stays enabled even if a legacy value tried to disable it. */
export function buildNotificationSettingsPayload(
	items: readonly SystemSettingItemView[],
	values: NotificationFormValues,
): Record<string, unknown> {
	const original = buildNotificationFormValues(items).notifications;
	const current = values.notifications;
	const payload: Record<string, unknown> = {};
	const known = new Set<string>(MUTABLE_NOTIFICATION_CATEGORIES);
	const categories = [...new Set(current.disabledCategories.map((category) => category.trim()))].filter((category) => known.has(category));
	if (categories.join(",") !== original.disabledCategories.join(",")) {
		payload["notifications.disabledCategories"] = categories;
	}

	for (const field of ["digestWindowMinutes", "channelLimitPerHour"] as const) {
		if (Number(current[field]) !== Number(original[field])) {
			payload[`notifications.${field}`] = Number(current[field]);
		}
	}

	for (const field of ["quietHoursStart", "quietHoursEnd"] as const) {
		if (current[field].trim() !== original[field].trim()) {
			payload[`notifications.${field}`] = current[field].trim();
		}
	}

	return payload;
}

const NOTIFICATION_SETTING_KEY_SET: ReadonlySet<string> = new Set(NOTIFICATION_SETTING_KEYS);

function isNotificationSettingKey(key: string): key is NotificationSettingKey {
	return NOTIFICATION_SETTING_KEY_SET.has(key);
}

export function notificationSettingKeys(items: readonly SystemSettingItemView[]): string[] {
	return items.map((item) => item.key).filter((key) => isNotificationSettingKey(key));
}

function categoryLabel(category: MutableNotificationCategory): string {
	if (category === "library") return m.admin_notifications_category_library();
	if (category === "playback") return m.admin_notifications_category_playback();
	if (category === "system") return m.admin_notifications_category_system();

	return m.admin_notifications_category_plugins();
}

/** Admin form for the server-owned notification delivery settings. */
export function NotificationSettingsForm({
	items,
	onSave,
	onResetKeys,
	isSaving,
	isResetting,
	searchQuery = "",
}: {
	items: SystemSettingItemView[];
	onSave: (updates: Record<string, unknown>) => Promise<unknown>;
	onResetKeys: (keys: string[]) => Promise<unknown>;
	isSaving: boolean;
	isResetting: boolean;
	searchQuery?: string;
}) {
	const [errors, setErrors] = useState<NotificationSettingErrors>({});
	const form = useForm({
		defaultValues: buildNotificationFormValues(items),
		onSubmit: async ({ value }) => {
			const nextErrors = validateNotificationSettings(value, items);
			setErrors(nextErrors);
			if (Object.keys(nextErrors).length > 0) return;

			const payload = buildNotificationSettingsPayload(items, value);
			if (Object.keys(payload).length > 0) await onSave(payload);
		},
	});
	// Reset on a real server change only; a parent re-render with a fresh array keeps the drafts.
	const revision = settingsRevision(items);
	const lastRevision = useRef(revision);
	useEffect(() => {
		if (lastRevision.current === revision) return;
		lastRevision.current = revision;
		form.reset(buildNotificationFormValues(items));
	}, [revision, form, items]);

	const disabled = isSaving || isResetting;
	const normalizedQuery = searchQuery.trim().toLowerCase();
	const isVisible = (label: string) => normalizedQuery === "" || label.toLowerCase().includes(normalizedQuery);
	const digestBounds = notificationSettingBounds(items, "digestWindowMinutes");
	const limitBounds = notificationSettingBounds(items, "channelLimitPerHour");

	return (
		<form
			className="flex flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault();
				detach(form.handleSubmit());
			}}
		>
			<fieldset className="flex flex-col gap-2" hidden={!isVisible(m.admin_notifications_categories())}>
				<legend className="text-sm font-medium">{m.admin_notifications_categories()}</legend>
				<p className="text-muted-foreground text-xs">{m.admin_notifications_categories_hint()}</p>
				<form.Field name="notifications.disabledCategories">
					{(field) =>
						MUTABLE_NOTIFICATION_CATEGORIES.map((category) => {
							const label = categoryLabel(category);
							const enabled = !field.state.value.includes(category);

							return (
								<div key={category} className="flex min-h-10 items-center gap-2 text-sm">
									<Switch
										id={`notification-category-${category}`}
										checked={enabled}
										disabled={disabled}
										aria-label={label}
										onCheckedChange={(checked) =>
											field.handleChange(
												checked ? field.state.value.filter((value) => value !== category) : [...field.state.value, category],
											)
										}
									/>
									<Label htmlFor={`notification-category-${category}`}>{label}</Label>
								</div>
							);
						})
					}
				</form.Field>
				<div className="flex min-h-10 items-center gap-2 text-sm">
					<Switch id="notification-category-security" checked disabled aria-label={m.admin_notifications_category_security()} />
					<Label htmlFor="notification-category-security">{m.admin_notifications_category_security()}</Label>
				</div>
				<p className="text-muted-foreground text-xs">{m.admin_notifications_security_always_on()}</p>
			</fieldset>

			<div className="flex flex-col gap-1.5" hidden={!isVisible(m.admin_notifications_digest_window())}>
				<Label htmlFor="notifications-digest-window">{m.admin_notifications_digest_window()}</Label>
				<p className="text-muted-foreground text-xs">{m.admin_notifications_digest_hint()}</p>
				<form.Field name="notifications.digestWindowMinutes">
					{(field) => (
						<Input
							id="notifications-digest-window"
							type="number"
							min={digestBounds.min}
							max={digestBounds.max}
							value={field.state.value}
							disabled={disabled}
							aria-invalid={errors.digestWindowMinutes === true}
							onChange={(event) => field.handleChange(event.target.value)}
							className="sm:w-48"
						/>
					)}
				</form.Field>
				{errors.digestWindowMinutes === true && (
					<p role="alert" className="text-destructive text-xs">
						{m.admin_settings_number_range({ min: digestBounds.min, max: digestBounds.max })}
					</p>
				)}
			</div>

			<fieldset className="flex flex-col gap-2" hidden={!isVisible(m.admin_notifications_quiet_hours())}>
				<legend className="text-sm font-medium">{m.admin_notifications_quiet_hours()}</legend>
				<p className="text-muted-foreground text-xs">{m.admin_notifications_quiet_hint()}</p>
				<div className="flex flex-wrap gap-4">
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="notifications-quiet-start">{m.admin_notifications_quiet_start()}</Label>
						<form.Field name="notifications.quietHoursStart">
							{(field) => (
								<Input
									id="notifications-quiet-start"
									inputMode="numeric"
									placeholder="HH:MM"
									value={field.state.value}
									disabled={disabled}
									aria-invalid={errors.quietHoursStart === true || errors.quietHoursPair === true}
									onChange={(event) => field.handleChange(event.target.value)}
									className="sm:w-32"
								/>
							)}
						</form.Field>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="notifications-quiet-end">{m.admin_notifications_quiet_end()}</Label>
						<form.Field name="notifications.quietHoursEnd">
							{(field) => (
								<Input
									id="notifications-quiet-end"
									inputMode="numeric"
									placeholder="HH:MM"
									value={field.state.value}
									disabled={disabled}
									aria-invalid={errors.quietHoursEnd === true || errors.quietHoursPair === true}
									onChange={(event) => field.handleChange(event.target.value)}
									className="sm:w-32"
								/>
							)}
						</form.Field>
					</div>
				</div>
				{errors.quietHoursStart === true && (
					<p role="alert" className="text-destructive text-xs">
						{m.admin_notifications_time_invalid()}
					</p>
				)}
				{errors.quietHoursEnd === true && (
					<p role="alert" className="text-destructive text-xs">
						{m.admin_notifications_time_invalid()}
					</p>
				)}
				{errors.quietHoursPair === true && (
					<p role="alert" className="text-destructive text-xs">
						{m.admin_notifications_quiet_pair_invalid()}
					</p>
				)}
			</fieldset>

			<div className="flex flex-col gap-1.5" hidden={!isVisible(m.admin_notifications_channel_limit())}>
				<Label htmlFor="notifications-channel-limit">{m.admin_notifications_channel_limit()}</Label>
				<p className="text-muted-foreground text-xs">{m.admin_notifications_channel_limit_hint()}</p>
				<form.Field name="notifications.channelLimitPerHour">
					{(field) => (
						<Input
							id="notifications-channel-limit"
							type="number"
							min={limitBounds.min}
							max={limitBounds.max}
							value={field.state.value}
							disabled={disabled}
							aria-invalid={errors.channelLimitPerHour === true}
							onChange={(event) => field.handleChange(event.target.value)}
							className="sm:w-48"
						/>
					)}
				</form.Field>
				{errors.channelLimitPerHour === true && (
					<p role="alert" className="text-destructive text-xs">
						{m.admin_settings_number_range({ min: limitBounds.min, max: limitBounds.max })}
					</p>
				)}
			</div>

			<div className="border-border/80 mt-2 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
				<ConfirmAction
					trigger={
						<Button type="button" variant="destructive-outline" size="sm" disabled={disabled}>
							<RotateCcw className="size-3.5" />
							{m.admin_settings_restore_section()}
						</Button>
					}
					title={m.admin_settings_restore_section_confirm()}
					description={m.admin_settings_reset_section_notice()}
					confirmLabel={m.admin_settings_restore_default()}
					onConfirm={() => {
						setErrors({});

						return onResetKeys(notificationSettingKeys(items));
					}}
				/>
				<Button type="submit" size="sm" disabled={disabled}>
					<Check className="size-3.5" />
					{m.common_save_changes()}
				</Button>
			</div>
		</form>
	);
}
