import type { SystemSettingItemView } from "@reelvault/sdk";
import { RotateCcw } from "lucide-react";
import { useId } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

import {
	isNotificationExtraModified,
	isValidNotificationWebhookUrl,
	NOTIFICATION_WEBHOOK_URL_KEY,
	type NotificationExtraValues,
} from "./notification-settings-form.utils";
import { SettingField } from "./setting-field";
import { matchesSettingSearch, resolveFieldValue } from "./settings-group-form-utils";
import { getSettingDescription, getSettingLabel } from "./settings-i18n-registry";

/**
 * The webhook URL is write-only: the server returns a redacted origin, so it is
 * shown read-only and the admin can only enter a new URL (empty keeps it).
 */
function WebhookUrlField({
	item,
	value,
	disabled,
	onChange,
	onResetSingle,
}: {
	item: SystemSettingItemView;
	value: unknown;
	disabled: boolean;
	onChange: (key: string, value: unknown) => void;
	onResetSingle: (item: SystemSettingItemView) => void;
}) {
	const fieldId = useId();
	const errorId = `${fieldId}-error`;
	const label = getSettingLabel(item.key);
	const description = getSettingDescription(item.key);
	const maskedUrl = typeof item.value === "string" ? item.value.trim() : "";
	const draft = typeof value === "string" ? value : "";
	const invalid = !isValidNotificationWebhookUrl(draft);
	const isUnsaved = isNotificationExtraModified(item, draft);
	const canReset = item.isCustom || draft.trim().length > 0;

	return (
		<div className="border-border/60 bg-card/50 hover:border-border flex h-full flex-col justify-between gap-3 rounded-lg border p-4 transition-[border-color,background-color,color,box-shadow] sm:flex-row sm:items-center">
			<fieldset className="m-0 flex min-w-0 flex-1 flex-col gap-1.5 border-0 p-0">
				<legend className="text-foreground text-sm font-semibold" title={item.key}>
					{label}
				</legend>
				{item.isCustom && (
					<Badge tone="primary" variant="secondary">
						{m.admin_settings_custom_value()}
					</Badge>
				)}
				{isUnsaved && <Badge variant="warning-outline">{m.admin_settings_unsaved_change()}</Badge>}
				{description && <p className="text-muted-foreground text-xs leading-relaxed">{description}</p>}
				<p className="flex flex-wrap items-center gap-2 text-xs">
					<span className="text-muted-foreground">{m.admin_settings_label_notifications_webhook_current_url()}</span>
					<code className="bg-muted/60 text-foreground rounded px-1.5 py-0.5 font-mono">{maskedUrl || m.common_none_lowercase()}</code>
				</p>
				<Label htmlFor={fieldId} size="xs" tone="muted" className="mt-1">
					{m.admin_settings_label_notifications_webhook_new_url()}
				</Label>
				<Input
					id={fieldId}
					type="url"
					inputMode="url"
					autoComplete="off"
					spellCheck={false}
					value={draft}
					disabled={disabled}
					aria-invalid={invalid}
					aria-describedby={invalid ? errorId : undefined}
					placeholder="https://hooks.example.com/..."
					onChange={(event) => onChange(item.key, event.target.value)}
					className="sm:w-96"
				/>
				{invalid && (
					<p id={errorId} role="alert" className="text-destructive text-xs">
						{m.admin_settings_notifications_webhook_url_invalid()}
					</p>
				)}
			</fieldset>

			{canReset && (
				<Button
					tone="muted"
					type="button"
					variant="ghost"
					size="icon-xs"
					onClick={() => onResetSingle(item)}
					disabled={disabled}
					title={item.isCustom ? m.admin_settings_restore_factory_value() : m.admin_settings_undo_change()}
					aria-label={m.admin_settings_restore_default_for({ label })}
				>
					<RotateCcw className="size-3.5" />
				</Button>
			)}
		</div>
	);
}

/** Generic setting rows for the translated notification keys outside the custom delivery controls. */
export function NotificationExtraFields({
	items,
	values,
	revision,
	normalizedQuery,
	disabled,
	onChange,
	onResetSingle,
	onValidityChange,
}: {
	items: SystemSettingItemView[];
	values: NotificationExtraValues;
	revision: string;
	normalizedQuery: string;
	disabled: boolean;
	onChange: (key: string, value: unknown) => void;
	onResetSingle: (item: SystemSettingItemView) => void;
	onValidityChange: (key: string, invalid: boolean) => void;
}) {
	return (
		<>
			{items.map((item) => (
				<div key={item.key} hidden={!matchesSettingSearch(item, normalizedQuery)}>
					{item.key === NOTIFICATION_WEBHOOK_URL_KEY ? (
						<WebhookUrlField item={item} value={values[item.key]} disabled={disabled} onChange={onChange} onResetSingle={onResetSingle} />
					) : (
						<SettingField
							item={item}
							currentValue={resolveFieldValue(values[item.key], item.value)}
							resetKey={revision}
							onChange={(value) => onChange(item.key, value)}
							onResetSingle={() => onResetSingle(item)}
							onValidityChange={(invalid) => onValidityChange(item.key, invalid)}
							disabled={disabled}
						/>
					)}
				</div>
			))}
		</>
	);
}
