import type { SystemSettingItemView } from "@reelvault/sdk";
import type { NotificationExtraValues } from "./notification-settings-form.utils";
import { SettingField } from "./setting-field";
import { matchesSettingSearch, resolveFieldValue } from "./settings-group-form-utils";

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
					<SettingField
						item={item}
						currentValue={resolveFieldValue(values[item.key], item.value)}
						resetKey={revision}
						onChange={(value) => onChange(item.key, value)}
						onResetSingle={() => onResetSingle(item)}
						onValidityChange={(invalid) => onValidityChange(item.key, invalid)}
						disabled={disabled}
					/>
				</div>
			))}
		</>
	);
}
