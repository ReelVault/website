import type { SystemSettingItemView } from "@reelvault/sdk";
import { RotateCcw } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";

import { getSettingDescription, getSettingLabel, getSettingOptionLabel } from "./settings-i18n-registry";

/** Renders a setting value as text; objects are JSON-stringified to avoid "[object Object]". */
function settingValueToText(value: unknown): string {
	if (Array.isArray(value)) return value.join(", ");

	if (typeof value === "object" && value !== null) return JSON.stringify(value);

	if (typeof value === "string") return value;

	if (typeof value === "number" || typeof value === "boolean") return String(value);

	return "";
}

function isSettingUnsaved(currentValue: unknown, savedValue: unknown): boolean {
	return Array.isArray(currentValue) && Array.isArray(savedValue)
		? currentValue.join(",") !== savedValue.join(",")
		: currentValue !== savedValue;
}

function parseArrayValues(raw: string): string[] {
	return raw
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
}

/** Number fields keep a text draft and only commit a finite value on blur/Enter —
 * `Number("")`/`Number("-")` previously committed 0/NaN and re-rendered as 0.
 * A refreshed `initial` (another admin's save adopted by the form merge) is
 * adopted only while the field is clean and unfocused; an uncommitted draft
 * is never remounted away (the `fields.tsx` NumberFieldInput pattern). */
function NumberSettingInput({
	id,
	initial,
	resetKey,
	onCommit,
	onValidityChange,
	disabled,
	min,
	max,
}: {
	id: string;
	initial: string;
	/** Changes on server re-seed or section reset; clears a clean invalid draft. */
	resetKey?: string | undefined;
	onCommit: (val: unknown) => void;
	onValidityChange?: (invalid: boolean) => void;
	disabled?: boolean | undefined;
	min?: number | undefined;
	max?: number | undefined;
}) {
	const [draft, setDraft] = useState(initial);
	// The invalid flag remembers the prop values it was raised for, so a server
	// re-seed or section reset hides the error without an effect adjusting state.
	const [invalidFor, setInvalidFor] = useState<{ initial: string; resetKey: string | undefined } | null>(null);
	const isInvalid = invalidFor?.initial === initial && invalidFor.resetKey === resetKey;
	// `edited` marks an uncommitted keystroke burst; a focused-but-untouched
	// field is still clean. While either holds, the draft is shown; otherwise
	// the latest prop renders directly, so a refreshed value needs no state sync.
	const [edited, setEdited] = useState(false);
	const [focused, setFocused] = useState(false);
	const hasRange = min !== undefined && max !== undefined;
	const shownValue = edited || focused ? draft : initial;
	const validityRef = useRef(onValidityChange);

	useEffect(() => {
		validityRef.current = onValidityChange;
	});

	useEffect(
		() => () => {
			validityRef.current?.(false);
		},
		[],
	);

	const setInvalid = (invalid: boolean) => {
		if (invalid) {
			if (isInvalid) return;
			setInvalidFor({ initial, resetKey });
			onValidityChange?.(true);

			return;
		}
		setInvalidFor(null);
		if (isInvalid) onValidityChange?.(false);
	};

	const commit = () => {
		setFocused(false);
		const trimmed = draft.trim();
		const outOfRange = hasRange && (Number(trimmed) < min || Number(trimmed) > max);
		if (trimmed === "" || !Number.isFinite(Number(trimmed)) || outOfRange) {
			setDraft(initial);
			setInvalid(true);
			setEdited(false);

			return;
		}

		if (!edited) {
			// Clean blur: adopt the latest prop instead of recommitting a stale draft.
			setDraft(initial);
			setInvalid(false);

			return;
		}

		setInvalid(false);
		setEdited(false);
		onCommit(Number(trimmed));
	};

	return (
		<div className="flex flex-col items-stretch gap-1 sm:items-end">
			<Input
				id={id}
				type="number"
				min={min}
				max={max}
				value={shownValue}
				onChange={(event) => {
					setDraft(event.target.value);
					setEdited(true);
					setInvalid(false);
				}}
				onFocus={() => {
					setDraft(initial);
					setFocused(true);
				}}
				onBlur={commit}
				onKeyDown={(event) => {
					// Blur commits; committing here as well saved the value twice.
					if (event.key === "Enter") event.currentTarget.blur();
				}}
				disabled={disabled}
				aria-invalid={isInvalid}
				className="min-w-0 shrink-0 text-right sm:w-32"
			/>
			{isInvalid && (
				<p role="alert" className="text-destructive text-xs">
					{hasRange ? m.admin_settings_number_range({ min, max }) : m.admin_settings_number_invalid()}
				</p>
			)}
		</div>
	);
}

function EnumSettingControl({
	item,
	currentValue,
	onChange,
	fieldId,
	disabled,
}: {
	item: SystemSettingItemView;
	currentValue: unknown;
	onChange: (val: unknown) => void;
	fieldId: string;
	disabled?: boolean;
}) {
	return (
		<Select value={String(currentValue ?? item.default)} onValueChange={onChange} disabled={disabled}>
			<SelectTrigger density="compact" id={fieldId} className="min-w-0 flex-1 sm:w-56 sm:flex-none">
				<SelectValue placeholder={m.admin_settings_select_option()} />
			</SelectTrigger>
			<SelectContent>
				{item.options?.map((opt: string) => (
					<SelectItem key={opt} value={opt}>
						{getSettingOptionLabel(item.key, opt)}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

function NumberSettingControl({
	item,
	currentValue,
	resetKey,
	onChange,
	onValidityChange,
	fieldId,
	disabled,
}: {
	item: SystemSettingItemView;
	currentValue: unknown;
	resetKey?: string | undefined;
	onChange: (val: unknown) => void;
	onValidityChange?: ((invalid: boolean) => void) | undefined;
	fieldId: string;
	disabled?: boolean;
}) {
	return (
		<NumberSettingInput
			id={fieldId}
			initial={currentValue !== undefined && currentValue !== null ? settingValueToText(currentValue) : ""}
			resetKey={resetKey}
			onCommit={onChange}
			onValidityChange={onValidityChange}
			disabled={disabled}
			min={item.min}
			max={item.max}
		/>
	);
}

/** Controlled text draft (was `defaultValue` + remounting key): a refreshed
 * server value is adopted only while clean and unfocused, and a clean blur
 * adopts the latest prop instead of recommitting the stale draft. */
function StringArraySettingControl({
	currentValue,
	onChange,
	fieldId,
	disabled,
}: {
	currentValue: unknown;
	onChange: (val: unknown) => void;
	fieldId: string;
	disabled?: boolean;
}) {
	const initial = Array.isArray(currentValue) ? currentValue.join(", ") : settingValueToText(currentValue);
	const [draft, setDraft] = useState(initial);
	const [edited, setEdited] = useState(false);
	const [focused, setFocused] = useState(false);
	// Same draft-vs-prop display as the number field: the latest prop renders
	// unless a focused or edited draft must survive a refreshed value.
	const shownValue = edited || focused ? draft : initial;

	return (
		<Input
			id={fieldId}
			type="text"
			value={shownValue}
			onChange={(event) => {
				setDraft(event.target.value);
				setEdited(true);
			}}
			onFocus={() => {
				setDraft(initial);
				setFocused(true);
			}}
			onBlur={() => {
				setFocused(false);
				if (!edited) {
					// Clean blur: adopt the latest prop; never recommit a stale draft.
					setDraft(initial);

					return;
				}

				setEdited(false);
				onChange(parseArrayValues(draft));
			}}
			onKeyDown={(e) => {
				if (e.key === "Enter") e.currentTarget.blur();
			}}
			disabled={disabled}
			placeholder=".mp4, .mkv, .avi"
			className="min-w-0 flex-1 sm:w-64 sm:flex-none"
		/>
	);
}

function TextSettingControl({
	item,
	currentValue,
	onChange,
	fieldId,
	disabled,
}: {
	item: SystemSettingItemView;
	currentValue: unknown;
	onChange: (val: unknown) => void;
	fieldId: string;
	disabled?: boolean;
}) {
	return (
		<Input
			id={fieldId}
			type="text"
			value={currentValue !== null && currentValue !== undefined ? settingValueToText(currentValue) : ""}
			onChange={(e) => onChange(e.target.value)}
			disabled={disabled}
			placeholder={item.default === null ? m.common_none_lowercase() : settingValueToText(item.default)}
			className="min-w-0 flex-1 sm:w-48 sm:flex-none"
		/>
	);
}

function SettingControl({
	item,
	currentValue,
	resetKey,
	onChange,
	onValidityChange,
	fieldId,
	label,
	disabled,
}: {
	item: SystemSettingItemView;
	currentValue: unknown;
	resetKey?: string | undefined;
	onChange: (val: unknown) => void;
	onValidityChange?: ((invalid: boolean) => void) | undefined;
	fieldId: string;
	label: string;
	disabled?: boolean;
}) {
	let control: ReactNode;
	if (item.type === "boolean") {
		control = <Switch id={fieldId} checked={Boolean(currentValue)} onCheckedChange={onChange} disabled={disabled} aria-label={label} />;
	} else if (item.type === "enum" && item.options) {
		control = <EnumSettingControl item={item} currentValue={currentValue} onChange={onChange} fieldId={fieldId} disabled={disabled} />;
	} else if (item.type === "number") {
		control = (
			<NumberSettingControl
				item={item}
				currentValue={currentValue}
				resetKey={resetKey}
				onChange={onChange}
				onValidityChange={onValidityChange}
				fieldId={fieldId}
				disabled={disabled}
			/>
		);
	} else if (item.type === "string_array") {
		control = <StringArraySettingControl currentValue={currentValue} onChange={onChange} fieldId={fieldId} disabled={disabled} />;
	} else {
		control = <TextSettingControl item={item} currentValue={currentValue} onChange={onChange} fieldId={fieldId} disabled={disabled} />;
	}

	return <div className="flex shrink-0 items-center gap-2">{control}</div>;
}

function SettingFieldDetails({
	item,
	label,
	description,
	isUnsaved,
	fieldId,
}: {
	item: SystemSettingItemView;
	label: string;
	description: string;
	isUnsaved: boolean;
	fieldId: string;
}) {
	return (
		<div className="flex flex-1 flex-col gap-1">
			<div className="flex flex-wrap items-center gap-2">
				<Label weight="semibold" htmlFor={fieldId} title={item.key}>
					{label}
				</Label>
				{item.isCustom && (
					<Badge tone="primary" variant="secondary">
						{m.admin_settings_custom_value()}
					</Badge>
				)}
				{isUnsaved && <Badge variant="warning-outline">{m.admin_settings_unsaved_change()}</Badge>}
			</div>
			{description && <p className="text-muted-foreground text-xs leading-relaxed">{description}</p>}
			{item.restartRequired && <p className="text-warning text-xs font-medium">{m.admin_settings_takes_effect_on_restart()}</p>}
			<p className="text-muted-foreground/80 font-mono text-xs">
				{m.admin_settings_default_word()}{" "}
				<span className="text-foreground/80 font-medium">
					{item.default === null ? m.common_none_lowercase() : settingValueToText(item.default)}
				</span>
			</p>
		</div>
	);
}

export function SettingField({
	item,
	currentValue,
	resetKey,
	onChange,
	onResetSingle,
	onValidityChange,
	disabled,
}: {
	item: SystemSettingItemView;
	currentValue: unknown;
	resetKey?: string | undefined;
	onChange: (val: unknown) => void;
	onResetSingle: () => void;
	onValidityChange?: ((invalid: boolean) => void) | undefined;
	disabled?: boolean;
}) {
	const isUnsaved = isSettingUnsaved(currentValue, item.value);
	const canReset = item.isCustom || isUnsaved;
	const label = getSettingLabel(item.key);
	const description = getSettingDescription(item.key);
	const fieldId = useId();

	return (
		<div className="border-border/60 bg-card/50 hover:border-border flex h-full flex-col justify-between gap-3 rounded-lg border p-4 transition-[border-color,background-color,color,box-shadow] sm:flex-row sm:items-center">
			<SettingFieldDetails item={item} label={label} description={description} isUnsaved={isUnsaved} fieldId={fieldId} />

			<SettingControl
				item={item}
				currentValue={currentValue}
				resetKey={resetKey}
				onChange={onChange}
				onValidityChange={onValidityChange}
				fieldId={fieldId}
				label={label}
				disabled={disabled}
			/>

			{canReset && (
				<Button
					tone="muted"
					type="button"
					variant="ghost"
					size="icon-xs"
					onClick={onResetSingle}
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
