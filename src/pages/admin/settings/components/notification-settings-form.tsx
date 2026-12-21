import type { SystemSettingItemView } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { Check, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { MUTABLE_NOTIFICATION_CATEGORIES, type MutableNotificationCategory } from "@/utils/notification-preferences";

import { NotificationExtraFields } from "./notification-extra-fields";
import {
	buildNotificationExtraValues,
	buildNotificationFormValues,
	buildNotificationSettingsPayload,
	hasNotificationChanges,
	hasNotificationExtraChanges,
	isValidNotificationWebhookUrl,
	mergeNotificationExtraValues,
	mergeNotificationFormValues,
	NOTIFICATION_WEBHOOK_URL_KEY,
	notificationExtraItems,
	type NotificationExtraValues,
	notificationSettingBounds,
	type NotificationSettingErrors,
	notificationSettingKeys,
	validateNotificationSettings,
} from "./notification-settings-form.utils";
import { resolveFieldValue, settingsRevision } from "./settings-group-form-utils";
import { NOTIFICATIONS_TRANSLATIONS } from "./settings-i18n-notifications";

function categoryLabel(category: MutableNotificationCategory): string {
	if (category === "library") return m.admin_notifications_category_library();
	if (category === "playback") return m.admin_notifications_category_playback();
	if (category === "system") return m.admin_notifications_category_system();

	return m.admin_notifications_category_plugins();
}

function NotificationCategoryField({
	value,
	onChange,
	disabled,
	hidden,
}: {
	value: string[];
	onChange: (next: string[]) => void;
	disabled: boolean;
	hidden: boolean;
}) {
	return (
		<fieldset className="flex flex-col gap-2" hidden={hidden}>
			<legend className="text-sm font-medium">{m.admin_notifications_categories()}</legend>
			<p className="text-muted-foreground text-xs">{m.admin_notifications_categories_hint()}</p>
			{MUTABLE_NOTIFICATION_CATEGORIES.map((category) => {
				const label = categoryLabel(category);
				const enabled = !value.includes(category);

				return (
					<div key={category} className="flex min-h-10 items-center gap-2 text-sm">
						<Switch
							id={`notification-category-${category}`}
							checked={enabled}
							disabled={disabled}
							aria-label={label}
							onCheckedChange={(checked) => onChange(checked ? value.filter((entry) => entry !== category) : [...value, category])}
						/>
						<Label htmlFor={`notification-category-${category}`}>{label}</Label>
					</div>
				);
			})}
			<div className="flex min-h-10 items-center gap-2 text-sm">
				<Switch id="notification-category-security" checked disabled aria-label={m.admin_notifications_category_security()} />
				<Label htmlFor="notification-category-security">{m.admin_notifications_category_security()}</Label>
			</div>
			<p className="text-muted-foreground text-xs">{m.admin_notifications_security_always_on()}</p>
		</fieldset>
	);
}

function NotificationNumberField({
	id,
	label,
	hint,
	value,
	min,
	max,
	invalid,
	errorId,
	errorText,
	disabled,
	hidden,
	onChange,
}: {
	id: string;
	label: string;
	hint: string;
	value: string;
	min: number;
	max: number;
	invalid: boolean;
	errorId: string;
	errorText: string;
	disabled: boolean;
	hidden: boolean;
	onChange: (value: string) => void;
}) {
	return (
		<div className="flex flex-col gap-1.5" hidden={hidden}>
			<Label htmlFor={id}>{label}</Label>
			<p className="text-muted-foreground text-xs">{hint}</p>
			<Input
				id={id}
				type="number"
				min={min}
				max={max}
				value={value}
				disabled={disabled}
				aria-invalid={invalid}
				aria-describedby={invalid ? errorId : undefined}
				onChange={(event) => onChange(event.target.value)}
				className="sm:w-48"
			/>
			{invalid && (
				<p id={errorId} role="alert" className="text-destructive text-xs">
					{errorText}
				</p>
			)}
		</div>
	);
}

function NotificationFormActions({
	disabled,
	hasInvalidExtra,
	hasChanges,
	onReset,
}: {
	disabled: boolean;
	hasInvalidExtra: boolean;
	hasChanges: boolean;
	onReset: () => Promise<unknown>;
}) {
	return (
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
				onConfirm={onReset}
			/>
			<Button type="submit" size="sm" disabled={disabled || !hasChanges || hasInvalidExtra}>
				<Check className="size-3.5" />
				{m.common_save_changes()}
			</Button>
		</div>
	);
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
	const [resetVersion, setResetVersion] = useState(0);
	const revision = settingsRevision(items);
	const resetToken = `${revision}:${resetVersion}`;
	// Invalid rows carry the reset token they were raised under, like SettingsGroupView:
	// a server re-seed or a restore clears stale entries that would otherwise block Save.
	const [invalidExtraFields, setInvalidExtraFields] = useState<ReadonlyMap<string, string>>(() => new Map());
	// The slice self-registers on import; require a translated label before rendering a public row.
	const extraItems = notificationExtraItems(items).filter((item) => item.key in NOTIFICATIONS_TRANSLATIONS);
	const setExtraValidity = (key: string, invalid: boolean) => {
		setInvalidExtraFields((previous) => {
			if (invalid) {
				if (previous.get(key) === resetToken) return previous;
				const next = new Map(previous);
				next.set(key, resetToken);

				return next;
			}
			if (!previous.has(key)) return previous;
			const next = new Map(previous);
			next.delete(key);

			return next;
		});
	};
	const [extraSync, setExtraSync] = useState<{
		revision: string;
		values: NotificationExtraValues;
		items: SystemSettingItemView[];
	}>(() => ({
		revision,
		values: buildNotificationExtraValues(items),
		items,
	}));
	if (extraSync.revision !== revision) {
		setExtraSync({ revision, values: mergeNotificationExtraValues(extraSync.items, extraSync.values, items), items });
	}
	const extraValues = extraSync.values;
	const hasInvalidExtra =
		extraItems.some((item) => invalidExtraFields.get(item.key) === resetToken) ||
		!isValidNotificationWebhookUrl(extraValues[NOTIFICATION_WEBHOOK_URL_KEY]);
	const setExtraValue = (key: string, value: unknown) =>
		setExtraSync((current) => ({ ...current, values: { ...current.values, [key]: value } }));
	const lastItems = useRef(items);
	const form = useForm({
		defaultValues: buildNotificationFormValues(items),
		onSubmit: async ({ value }) => {
			const nextErrors = validateNotificationSettings(value, items);
			setErrors(nextErrors);
			if (Object.keys(nextErrors).length > 0) return;
			if (hasInvalidExtra) return;

			const payload = buildNotificationSettingsPayload(items, value, extraValues);
			if (Object.keys(payload).length === 0) return;

			await onSave(payload);
			// The server only echoes a masked webhook URL, so a saved replacement
			// would keep looking dirty; clear the write-only draft on success.
			if (NOTIFICATION_WEBHOOK_URL_KEY in payload) setExtraValue(NOTIFICATION_WEBHOOK_URL_KEY, "");
		},
	});
	// Reset on a real server change only; a parent re-render with a fresh array keeps the drafts.
	// The reset merges per field: untouched fields adopt the new server value,
	// edited fields keep their unsaved draft.
	const lastRevision = useRef(revision);
	useEffect(() => {
		if (lastRevision.current === revision) return;
		lastRevision.current = revision;
		const previousItems = lastItems.current;
		lastItems.current = items;
		form.reset(mergeNotificationFormValues(previousItems, form.state.values, items));
	}, [revision, form, items]);

	const [hasChanges, setHasChanges] = useState(false);
	useEffect(() => {
		const syncHasChanges = () =>
			setHasChanges(hasNotificationChanges(form.state.values, items) || hasNotificationExtraChanges(extraValues, items));
		syncHasChanges();
		const subscription = form.store.subscribe(syncHasChanges);

		return () => subscription.unsubscribe();
	}, [extraValues, form, items]);

	// Unsaved edits: closing the tab asks the browser, leaving the page asks in the dialog below.
	const { leaveRequested, answerLeave } = useUnsavedChangesGuard(hasChanges);

	// A corrected field stops showing its submit-time error immediately,
	// instead of until the next submit.
	const clearErrors = (...keys: Array<keyof NotificationSettingErrors>) =>
		setErrors((previous) => {
			if (!keys.some((key) => previous[key] === true)) return previous;
			const next = { ...previous };
			for (const key of keys) next[key] = undefined;

			return next;
		});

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
			<form.Field name="notifications.disabledCategories">
				{(field) => (
					<NotificationCategoryField
						value={field.state.value}
						onChange={(next) => field.handleChange(next)}
						disabled={disabled}
						hidden={!isVisible(m.admin_notifications_categories())}
					/>
				)}
			</form.Field>

			<form.Field name="notifications.digestWindowMinutes">
				{(field) => (
					<NotificationNumberField
						id="notifications-digest-window"
						label={m.admin_notifications_digest_window()}
						hint={m.admin_notifications_digest_hint()}
						value={field.state.value}
						min={digestBounds.min}
						max={digestBounds.max}
						invalid={errors.digestWindowMinutes === true}
						errorId="notifications-digest-window-error"
						errorText={m.admin_settings_number_range({ min: digestBounds.min, max: digestBounds.max })}
						disabled={disabled}
						hidden={!isVisible(m.admin_notifications_digest_window())}
						onChange={(value) => {
							field.handleChange(value);
							clearErrors("digestWindowMinutes");
						}}
					/>
				)}
			</form.Field>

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
									aria-describedby={
										errors.quietHoursStart === true || errors.quietHoursPair === true
											? [
													errors.quietHoursStart === true && "notifications-quiet-start-error",
													errors.quietHoursPair === true && "notifications-quiet-pair-error",
												]
													.filter(Boolean)
													.join(" ")
											: undefined
									}
									onChange={(event) => {
										field.handleChange(event.target.value);
										clearErrors("quietHoursStart", "quietHoursPair");
									}}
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
									aria-describedby={
										errors.quietHoursEnd === true || errors.quietHoursPair === true
											? [
													errors.quietHoursEnd === true && "notifications-quiet-end-error",
													errors.quietHoursPair === true && "notifications-quiet-pair-error",
												]
													.filter(Boolean)
													.join(" ")
											: undefined
									}
									onChange={(event) => {
										field.handleChange(event.target.value);
										clearErrors("quietHoursEnd", "quietHoursPair");
									}}
									className="sm:w-32"
								/>
							)}
						</form.Field>
					</div>
				</div>
				{errors.quietHoursStart === true && (
					<p id="notifications-quiet-start-error" role="alert" className="text-destructive text-xs">
						{m.admin_notifications_time_invalid()}
					</p>
				)}
				{errors.quietHoursEnd === true && (
					<p id="notifications-quiet-end-error" role="alert" className="text-destructive text-xs">
						{m.admin_notifications_time_invalid()}
					</p>
				)}
				{errors.quietHoursPair === true && (
					<p id="notifications-quiet-pair-error" role="alert" className="text-destructive text-xs">
						{m.admin_notifications_quiet_pair_invalid()}
					</p>
				)}
			</fieldset>

			<form.Field name="notifications.channelLimitPerHour">
				{(field) => (
					<NotificationNumberField
						id="notifications-channel-limit"
						label={m.admin_notifications_channel_limit()}
						hint={m.admin_notifications_channel_limit_hint()}
						value={field.state.value}
						min={limitBounds.min}
						max={limitBounds.max}
						invalid={errors.channelLimitPerHour === true}
						errorId="notifications-channel-limit-error"
						errorText={m.admin_settings_number_range({ min: limitBounds.min, max: limitBounds.max })}
						disabled={disabled}
						hidden={!isVisible(m.admin_notifications_channel_limit())}
						onChange={(value) => {
							field.handleChange(value);
							clearErrors("channelLimitPerHour");
						}}
					/>
				)}
			</form.Field>

			<NotificationExtraFields
				items={extraItems}
				values={extraValues}
				revision={resetToken}
				normalizedQuery={normalizedQuery}
				disabled={disabled}
				onChange={setExtraValue}
				onResetSingle={(item) => {
					setResetVersion((version) => version + 1);
					if (item.isCustom) {
						detach(onResetKeys([item.key]));
					} else {
						setExtraValue(item.key, resolveFieldValue(undefined, item.default));
					}
				}}
				onValidityChange={setExtraValidity}
			/>

			<NotificationFormActions
				disabled={disabled}
				hasInvalidExtra={hasInvalidExtra}
				hasChanges={hasChanges}
				onReset={() => {
					setErrors({});
					setResetVersion((version) => version + 1);

					return onResetKeys(notificationSettingKeys(items));
				}}
			/>
			<UnsavedChangesDialog open={leaveRequested} onAnswer={answerLeave} />
		</form>
	);
}
