import type { SystemSettingItemView } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import { Check, RotateCcw, Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { SettingField } from "./setting-field";
import {
	buildInitial,
	hasModifiedItems,
	isItemModified,
	matchesSettingSearch,
	mergeSettingValues,
	readItemValue,
	resolveFieldValue,
	settingsRevision,
} from "./settings-group-form-utils";

/** Dynamic-key TanStack form — one field per setting, dirty diff at submit. */
export function SettingsGroupView({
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
	const form = useForm({
		defaultValues: buildInitial(items),
		onSubmit: async ({ value }) => {
			const changed: Record<string, unknown> = {};
			for (const item of items) {
				const current = readItemValue(value, item.key);
				if (current !== undefined && isItemModified(item, current)) {
					changed[item.key] = current;
				}
			}

			if (Object.keys(changed).length > 0) {
				await onSave(changed);
			}
		},
	});

	// Settings arrive async — re-seed only when the server contents actually change,
	// not when the parent re-renders with a freshly filtered array of the same values.
	// The re-seed merges per field: untouched fields adopt the new server value,
	// fields with unsaved edits keep them (another admin's save must not discard
	// work still waiting for this form's Save).
	const revision = settingsRevision(items);
	// A monotonic generation gives each re-seed/reset a fresh token even when the
	// server values later return to an earlier revision.
	const [syncGeneration, setSyncGeneration] = useState({ revision, generation: 0 });
	if (syncGeneration.revision !== revision) {
		setSyncGeneration({ revision, generation: syncGeneration.generation + 1 });
	}
	const lastRevision = useRef(revision);
	const lastItems = useRef(items);
	useEffect(() => {
		if (lastRevision.current === revision) return;
		lastRevision.current = revision;
		const previousItems = lastItems.current;
		lastItems.current = items;
		form.reset(mergeSettingValues(previousItems, form.state.values, items));
	}, [revision, form, items]);

	const [resetVersion, setResetVersion] = useState(0);
	const resetToken = `${syncGeneration.generation}:${resetVersion}`;
	const [hasChanges, setHasChanges] = useState(false);
	useEffect(() => {
		const syncHasChanges = () => setHasChanges(hasModifiedItems(form.state.values, items));
		syncHasChanges();
		const subscription = form.store.subscribe(syncHasChanges);

		return () => subscription.unsubscribe();
	}, [form, items]);

	// A number field with an invalid draft never commits it to the form, so
	// without this the Save button would report success while dropping the edit.
	// Entries carry the reset token they were raised under; a re-seed or reset
	// invalidates stale entries without needing an extra state-clearing effect.
	const [invalidFields, setInvalidFields] = useState<ReadonlyMap<string, string>>(() => new Map());
	const setSettingValidity = (key: string, invalid: boolean) => {
		setInvalidFields((previous) => {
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
	const hasInvalidSetting = items.some((item) => invalidFields.get(item.key) === resetToken);

	// Unsaved edits: closing the tab asks the browser, leaving the page asks in the dialog below.
	const { leaveRequested, answerLeave } = useUnsavedChangesGuard(hasChanges);

	const handleResetSingle = (item: SystemSettingItemView) => {
		setResetVersion((version) => version + 1);
		if (item.isCustom) {
			detach(onResetKeys([item.key]));
		} else {
			form.setFieldValue(item.key, item.default);
		}
	};

	const handleResetAllSection = async () => {
		const allKeys = items.map((i) => i.key);
		setResetVersion((version) => version + 1);
		await onResetKeys(allKeys);
	};

	const disabled = isSaving || isResetting;

	// Search only hides rows: every field stays mounted, so edits in hidden rows are still saved.
	const normalizedQuery = searchQuery.trim().toLowerCase();
	const isVisible = (item: SystemSettingItemView) => normalizedQuery === "" || matchesSettingSearch(item, normalizedQuery);
	const visibleItems = items.filter((item) => isVisible(item));
	const hasVisibleItems = visibleItems.length > 0;
	// An odd last visible setting spans both columns instead of standing alone in its row.
	const spanningKey = visibleItems.length % 2 === 1 ? visibleItems.at(-1)?.key : undefined;

	return (
		<div className="flex flex-col gap-4">
			{/* Rows split into two columns only when the panel is wide enough for a label and its control side by side. */}
			<div className="@container">
				<div className="grid grid-cols-1 gap-3 @5xl:grid-cols-2">
					{items.map((item) => (
						<div key={item.key} className={cn(item.key === spanningKey && "@5xl:col-span-2")} hidden={!isVisible(item)}>
							<form.Field name={item.key}>
								{(field) => (
									<SettingField
										item={item}
										currentValue={resolveFieldValue(field.state.value, item.value)}
										resetKey={resetToken}
										onChange={(val) => field.handleChange(val)}
										onResetSingle={() => handleResetSingle(item)}
										onValidityChange={(invalid) => setSettingValidity(item.key, invalid)}
										disabled={disabled}
									/>
								)}
							</form.Field>
						</div>
					))}
				</div>
			</div>
			{normalizedQuery !== "" && !hasVisibleItems && (
				<p className="text-muted-foreground text-sm">{m.admin_settings_search_no_matches()}</p>
			)}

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
					onConfirm={handleResetAllSection}
				/>

				<div className="flex items-center gap-2">
					{hasChanges && <span className="text-muted-foreground text-xs">{m.admin_settings_unsaved_changes()}</span>}
					<Button
						type="button"
						size="sm"
						onClick={() => detach(form.handleSubmit())}
						disabled={!hasChanges || hasInvalidSetting || disabled}
					>
						{isSaving ? <Save className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
						{m.common_save_changes()}
					</Button>
				</div>
			</div>
			<UnsavedChangesDialog open={leaveRequested} onAnswer={answerLeave} />
		</div>
	);
}
