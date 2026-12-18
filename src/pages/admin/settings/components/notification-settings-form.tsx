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
import {
	buildNotificationFormValues,
	buildNotificationSettingsPayload,
	hasNotificationChanges,
	mergeNotificationFormValues,
	type NotificationSettingErrors,
	notificationSettingBounds,
	notificationSettingKeys,
	validateNotificationSettings,
} from "./notification-settings-form.utils";
import { settingsRevision } from "./settings-group-form-utils";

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
	// The reset merges per field: untouched fields adopt the new server value,
	// edited fields keep their unsaved draft.
	const revision = settingsRevision(items);
	const lastRevision = useRef(revision);
	const lastItems = useRef(items);
	useEffect(() => {
		if (lastRevision.current === revision) return;
		lastRevision.current = revision;
		const previousItems = lastItems.current;
		lastItems.current = items;
		form.reset(mergeNotificationFormValues(previousItems, form.state.values, items));
	}, [revision, form, items]);

	const [hasChanges, setHasChanges] = useState(false);
	useEffect(() => {
		const syncHasChanges = () => setHasChanges(hasNotificationChanges(form.state.values, items));
		syncHasChanges();
		const subscription = form.store.subscribe(syncHasChanges);

		return () => subscription.unsubscribe();
	}, [form, items]);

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
							aria-describedby={errors.digestWindowMinutes === true ? "notifications-digest-window-error" : undefined}
							onChange={(event) => {
								field.handleChange(event.target.value);
								clearErrors("digestWindowMinutes");
							}}
							className="sm:w-48"
						/>
					)}
				</form.Field>
				{errors.digestWindowMinutes === true && (
					<p id="notifications-digest-window-error" role="alert" className="text-destructive text-xs">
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
							aria-describedby={errors.channelLimitPerHour === true ? "notifications-channel-limit-error" : undefined}
							onChange={(event) => {
								field.handleChange(event.target.value);
								clearErrors("channelLimitPerHour");
							}}
							className="sm:w-48"
						/>
					)}
				</form.Field>
				{errors.channelLimitPerHour === true && (
					<p id="notifications-channel-limit-error" role="alert" className="text-destructive text-xs">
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
				<Button type="submit" size="sm" disabled={disabled || !hasChanges}>
					<Check className="size-3.5" />
					{m.common_save_changes()}
				</Button>
			</div>
			<UnsavedChangesDialog open={leaveRequested} onAnswer={answerLeave} />
		</form>
	);
}
