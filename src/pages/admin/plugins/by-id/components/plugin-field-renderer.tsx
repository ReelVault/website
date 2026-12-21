import type { PluginConfigDetails } from "@reelvault/sdk";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { resolvePluginText } from "@/client/hooks/use-plugin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";

interface PluginFieldRendererProps {
	field: PluginConfigDetails["fields"][number];
	value: unknown;
	showSecret: boolean;
	onToggleSecret: () => void;
	onChange: (val: unknown) => void;
	error?: string | undefined;
}

interface FieldRendererProps {
	field: PluginConfigDetails["fields"][number];
	value: unknown;
	onChange: (val: unknown) => void;
	error?: string | undefined;
}

/** Renders a plugin default value as text; objects are JSON-stringified. */
function defaultToText(value: unknown): string {
	if (value === null || value === undefined) return "";

	if (typeof value === "object") return JSON.stringify(value);

	if (typeof value === "string") return value;

	if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return String(value);

	return "";
}

type FieldType = PluginConfigDetails["fields"][number];

/** Label, required badge, optional description and default value shared by the card fields. */
function FieldHeading({
	field,
	beforeLabel,
	afterLabel,
	showDefault = true,
	htmlFor,
}: {
	field: FieldType;
	beforeLabel?: ReactNode;
	afterLabel?: ReactNode;
	showDefault?: boolean;
	/** Id of the labelled control; the switch row references the label id instead. */
	htmlFor?: string | undefined;
}) {
	return (
		<div className="flex items-center justify-between">
			<div className="flex flex-col gap-0.5">
				<div className="flex items-center gap-2">
					{beforeLabel}
					<Label weight="semibold" htmlFor={htmlFor}>
						{resolvePluginText(field.label)}
					</Label>
					{field.required && (
						<Badge tone="destructive" variant="outline">
							{m.common_required()}
						</Badge>
					)}
					{afterLabel}
				</div>
				{field.description && <p className="text-muted-foreground text-xs">{resolvePluginText(field.description)}</p>}
			</div>
			{showDefault && field.default !== undefined && (
				<span className="text-muted-foreground text-xs">
					{m.admin_plugins_default_value()} <span className="text-foreground font-mono">{defaultToText(field.default)}</span>
				</span>
			)}
		</div>
	);
}

/** Boolean fields render as a switch row. */
function BooleanFieldRenderer({ field, value, onChange, error }: FieldRendererProps) {
	const fallbackDefault = field.default === true;
	const isChecked = typeof value === "boolean" ? value : fallbackDefault;
	const labelId = `${useId()}-label`;

	return (
		<Card variant="subtle">
			<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex flex-col gap-1">
					<div className="flex items-center gap-2">
						<Label weight="semibold" className="cursor-pointer" id={labelId}>
							{resolvePluginText(field.label)}
						</Label>
						{field.required && (
							<Badge tone="destructive" variant="outline">
								{m.common_required()}
							</Badge>
						)}
					</div>
					{field.description && <p className="text-muted-foreground text-xs">{resolvePluginText(field.description)}</p>}
				</div>
				<Switch
					checked={isChecked}
					onCheckedChange={onChange}
					aria-labelledby={labelId}
					aria-required={field.required ? true : undefined}
					aria-invalid={error ? true : undefined}
				/>
			</CardContent>
		</Card>
	);
}

/** Number fields render a numeric input with the default shown beside the label. */
function NumberFieldRenderer({ field, value, onChange, error }: FieldRendererProps) {
	const numericDefault = typeof field.default === "number" ? field.default : 0;
	const numValue = typeof value === "number" ? value : numericDefault;
	// The box keeps its own text, so it can be cleared and retyped; only a finite
	// number reaches the form (Number("") would commit 0).
	const [draft, setDraft] = useState(String(numValue));
	const controlId = useId();

	return (
		<Card variant="subtle">
			<CardContent className="flex flex-col gap-3">
				<FieldHeading field={field} htmlFor={controlId} />
				<Input
					id={controlId}
					aria-required={field.required ? true : undefined}
					aria-invalid={error ? true : undefined}
					type="number"
					value={draft}
					min={field.min}
					max={field.max}
					step={field.step ?? 1}
					onChange={(e) => {
						setDraft(e.target.value);
						const parsed = Number(e.target.value);
						if (e.target.value.trim() !== "" && Number.isFinite(parsed)) onChange(parsed);
					}}
					onBlur={() => setDraft(String(numValue))}
					placeholder={field.default !== undefined ? defaultToText(field.default) : ""}
					font="mono"
					className="max-w-xs"
				/>
			</CardContent>
		</Card>
	);
}

interface SelectFieldRendererProps extends FieldRendererProps {
	options: NonNullable<PluginConfigDetails["fields"][number]["options"]>;
}

/** Select fields render a dropdown over the declared options. */
function SelectFieldRenderer({ field, options, value, onChange, error }: SelectFieldRendererProps) {
	const stringDefault = typeof field.default === "string" ? field.default : "";
	const strValue = typeof value === "string" ? value : stringDefault;
	const controlId = useId();

	return (
		<Card variant="subtle">
			<CardContent className="flex flex-col gap-3">
				<FieldHeading field={field} htmlFor={controlId} />
				<Select value={strValue} onValueChange={(val) => onChange(val)}>
					<SelectTrigger
						id={controlId}
						aria-required={field.required ? true : undefined}
						aria-invalid={error ? true : undefined}
						className="max-w-xs"
					>
						<SelectValue placeholder={m.admin_settings_select_option()} />
					</SelectTrigger>
					<SelectContent>
						{options.map((opt) => (
							<SelectItem key={String(opt.value)} value={String(opt.value)}>
								{resolvePluginText(opt.label)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</CardContent>
		</Card>
	);
}

interface TextFieldRendererProps extends FieldRendererProps {
	showSecret: boolean;
	onToggleSecret: () => void;
}

/** Secret fields keep their mask/reveal chrome together, out of the renderer's branches. */
function SecretRevealButton({ showSecret, onToggleSecret }: { showSecret: boolean; onToggleSecret: () => void }) {
	const label = showSecret ? m.admin_plugins_hide_secret() : m.admin_plugins_show_secret();

	return (
		<Button
			tone="muted"
			type="button"
			variant="ghost"
			size="icon-sm"
			onClick={onToggleSecret}
			className="absolute top-1/2 right-1 -translate-y-1/2"
			aria-label={label}
			title={label}
		>
			{showSecret ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
		</Button>
	);
}

/** The heading of a secret field: key icon, secret badges and no default value. */
function SecretFieldHeading({ field, htmlFor }: { field: FieldType; htmlFor: string }) {
	return (
		<FieldHeading
			field={field}
			htmlFor={htmlFor}
			beforeLabel={<KeyRound className="text-warning size-3.5" />}
			afterLabel={
				<>
					<Badge variant="warning">{m.admin_plugins_secret_badge()}</Badge>
					{field.hasValue && <Badge variant="success-outline">{m.admin_plugins_secret_set()}</Badge>}
				</>
			}
			showDefault={false}
		/>
	);
}

/** String and secret fields render a text input; secrets are masked and get a reveal toggle. */
function TextFieldRenderer({ field, value, showSecret, onToggleSecret, onChange, error }: TextFieldRendererProps) {
	const stringDefault = typeof field.default === "string" ? field.default : "";
	const strValue = typeof value === "string" ? value : stringDefault;
	const isSecret = field.type === "secret";
	const secretPlaceholder = field.hasValue ? m.admin_plugins_secret_stored() : m.admin_plugins_enter_secret();
	const controlId = useId();

	return (
		<Card variant="subtle">
			<CardContent className="flex flex-col gap-3">
				{isSecret ? <SecretFieldHeading field={field} htmlFor={controlId} /> : <FieldHeading field={field} htmlFor={controlId} />}

				<div className="relative">
					<Input
						id={controlId}
						aria-required={field.required ? true : undefined}
						aria-invalid={error ? true : undefined}
						type={isSecret && !showSecret ? "password" : "text"}
						value={strValue}
						onChange={(e) => onChange(e.target.value)}
						placeholder={isSecret ? secretPlaceholder : ""}
						font={isSecret ? "mono" : "sans"}
						className={isSecret ? "pr-10" : undefined}
					/>
					{isSecret && <SecretRevealButton showSecret={showSecret} onToggleSecret={onToggleSecret} />}
				</div>
			</CardContent>
		</Card>
	);
}

/** Picks the renderer for one plugin config field; a select without options falls back to the text input. */
export function PluginFieldRenderer({ field, value, showSecret, onToggleSecret, onChange, error }: PluginFieldRendererProps) {
	if (field.type === "boolean") return <BooleanFieldRenderer field={field} value={value} error={error} onChange={onChange} />;

	if (field.type === "number") return <NumberFieldRenderer field={field} value={value} error={error} onChange={onChange} />;

	if (field.type === "select" && field.options) {
		return <SelectFieldRenderer field={field} options={field.options} value={value} error={error} onChange={onChange} />;
	}

	return (
		<TextFieldRenderer
			field={field}
			value={value}
			showSecret={showSecret}
			error={error}
			onToggleSecret={onToggleSecret}
			onChange={onChange}
		/>
	);
}
