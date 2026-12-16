import type { PluginSchemaFieldNode } from "@reelvault/sdk/plugin";
import { type ReactNode, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { m } from "@/paraglide/messages";
import { evaluateCondition, resolveLabel, type SchemaScope } from "./binding";

const INPUT_TYPE: Partial<Record<PluginSchemaFieldNode["input"], string>> = {
	number: "number",
	secret: "password",
	date: "date",
};

interface SchemaFieldProps {
	node: PluginSchemaFieldNode;
	scope: SchemaScope;
	value: unknown;
	onChange: (value: unknown) => void;
}

interface FieldHeadingProps {
	label: string;
	description?: string | undefined;
	requiredMark: ReactNode;
	/** Id of the labelled control (text/select/number fields). */
	htmlFor?: string | undefined;
	/** Id of the label element itself, referenced by the switch via `aria-labelledby`. */
	labelId?: string | undefined;
	required?: boolean;
}

function asText(value: unknown): string {
	if (value === null || value === undefined) return "";

	if (typeof value === "string") return value;

	if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return String(value);

	return "";
}

function FieldHeading({ label, description, requiredMark, htmlFor, labelId }: FieldHeadingProps) {
	return (
		<>
			<Label htmlFor={htmlFor} id={labelId}>
				{label}
				{requiredMark}
			</Label>
			{description ? <p className="text-muted-foreground text-xs">{description}</p> : null}
		</>
	);
}

function BooleanField({
	label,
	description,
	requiredMark,
	labelId,
	required,
	value,
	onChange,
}: FieldHeadingProps & { value: unknown; onChange: (value: unknown) => void }) {
	return (
		<div className="border-border/70 bg-card flex items-center justify-between gap-3 rounded-lg border p-3">
			<div className="space-y-0.5">
				<FieldHeading label={label} description={description} requiredMark={requiredMark} labelId={labelId} />
			</div>
			<Switch
				checked={value === true}
				onCheckedChange={(checked) => onChange(checked)}
				aria-labelledby={labelId}
				aria-required={required ? true : undefined}
			/>
		</div>
	);
}

function SelectField({
	node,
	label,
	description,
	requiredMark,
	htmlFor,
	required,
	placeholder,
	value,
	scope,
	onChange,
}: FieldHeadingProps & Pick<SchemaFieldProps, "node" | "value" | "scope" | "onChange"> & { placeholder?: string | undefined }) {
	return (
		<div>
			<FieldHeading label={label} description={description} requiredMark={requiredMark} htmlFor={htmlFor} />
			<Select value={asText(value)} onValueChange={(next) => onChange(next)}>
				<SelectTrigger id={htmlFor} aria-required={required ? true : undefined} className="mt-1.5 w-full">
					<SelectValue placeholder={placeholder ?? "—"} />
				</SelectTrigger>
				<SelectContent>
					{(node.options ?? []).map((option) => (
						<SelectItem key={String(option.value)} value={String(option.value)}>
							{resolveLabel(option.label, scope)}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

function StandardField({
	node,
	label,
	description,
	requiredMark,
	htmlFor,
	required,
	placeholder,
	value,
	onChange,
}: FieldHeadingProps & Pick<SchemaFieldProps, "node" | "value" | "onChange"> & { placeholder?: string | undefined }) {
	const type = INPUT_TYPE[node.input] ?? "text";

	let inputControl: ReactNode;
	if (node.input === "textarea") {
		inputControl = (
			<Textarea
				id={htmlFor}
				aria-required={required ? true : undefined}
				className="mt-1.5"
				value={asText(value)}
				placeholder={placeholder}
				rows={node.rows}
				onChange={(event) => onChange(event.target.value)}
			/>
		);
	} else if (node.input === "number") {
		inputControl = (
			<NumberFieldInput
				id={htmlFor}
				required={required}
				value={value}
				placeholder={placeholder}
				min={node.min}
				max={node.max}
				step={node.step}
				onChange={onChange}
			/>
		);
	} else {
		inputControl = (
			<Input
				id={htmlFor}
				aria-required={required ? true : undefined}
				className="mt-1.5"
				type={type}
				value={asText(value)}
				placeholder={placeholder}
				onChange={(event) => onChange(event.target.value)}
			/>
		);
	}

	return (
		<div>
			<FieldHeading label={label} description={description} requiredMark={requiredMark} htmlFor={htmlFor} />
			{inputControl}
		</div>
	);
}

/** Renders one form field with the host's input components. */
export function SchemaField({ node, scope, value, onChange }: SchemaFieldProps) {
	const controlId = useId();

	if (node.hiddenIf && evaluateCondition(node.hiddenIf, scope)) return null;

	const label = resolveLabel(node.label, scope);
	const description = node.description ? resolveLabel(node.description, scope) : undefined;
	const placeholder = node.placeholder ? resolveLabel(node.placeholder, scope) : undefined;
	const requiredMark = node.required ? (
		<>
			<span className="text-destructive" aria-hidden="true">
				{m.common_required_mark()}
			</span>
			<span className="sr-only">{`(${m.common_required()})`}</span>
		</>
	) : null;

	if (node.input === "switch" || node.input === "checkbox") {
		return (
			<BooleanField
				label={label}
				description={description}
				requiredMark={requiredMark}
				labelId={`${controlId}-label`}
				required={node.required}
				value={value}
				onChange={onChange}
			/>
		);
	}

	if (node.input === "select") {
		return (
			<SelectField
				node={node}
				scope={scope}
				value={value}
				onChange={onChange}
				label={label}
				description={description}
				requiredMark={requiredMark}
				htmlFor={controlId}
				required={node.required}
				placeholder={placeholder}
			/>
		);
	}

	return (
		<StandardField
			node={node}
			value={value}
			onChange={onChange}
			label={label}
			description={description}
			requiredMark={requiredMark}
			htmlFor={controlId}
			required={node.required}
			placeholder={placeholder}
		/>
	);
}

/** Number fields keep a text draft and commit only a finite value on blur/Enter
 * — `Number("")` was 0 and partial input produced NaN. A refreshed prop value
 * (data-source update) is adopted only while the field is clean and unfocused;
 * an uncommitted draft is never remounted away. */
function NumberFieldInput({
	id,
	required,
	value,
	placeholder,
	min,
	max,
	step,
	onChange,
}: {
	id?: string | undefined;
	required?: boolean;
	value: unknown;
	placeholder?: string | undefined;
	min?: number | undefined;
	max?: number | undefined;
	step?: number | undefined;
	onChange: (value: unknown) => void;
}) {
	const initial = typeof value === "number" ? String(value) : "";
	const [draft, setDraft] = useState(initial);
	// `edited` marks an uncommitted keystroke burst; a focused-but-untouched
	// field is still clean. While either holds, the draft is shown; otherwise
	// the latest prop renders directly, so a refreshed value needs no state sync.
	const [edited, setEdited] = useState(false);
	const [focused, setFocused] = useState(false);
	const shownValue = edited || focused ? draft : initial;

	const commit = () => {
		setFocused(false);
		const trimmed = draft.trim();
		if (trimmed === "" || !Number.isFinite(Number(trimmed))) {
			setDraft(initial);
			setEdited(false);

			return;
		}

		if (!edited) {
			// Clean blur: adopt the latest prop instead of recommitting a stale draft.
			setDraft(initial);

			return;
		}

		setEdited(false);
		onChange(Number(trimmed));
	};

	return (
		<Input
			id={id}
			aria-required={required ? true : undefined}
			className="mt-1.5"
			type="number"
			value={shownValue}
			placeholder={placeholder}
			min={min}
			max={max}
			step={step}
			onChange={(event) => {
				setDraft(event.target.value);
				setEdited(true);
			}}
			onFocus={() => {
				setDraft(initial);
				setFocused(true);
			}}
			onBlur={commit}
			onKeyDown={(event) => {
				if (event.key === "Enter") {
					commit();
					event.currentTarget.blur();
				}
			}}
		/>
	);
}
