import type { ContentRatingCatalog, ProfilePolicyRuleDefinition, ProfilePolicyRuleValue } from "@reelvault/sdk";
import { Badge } from "@/components/ui/badge";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ruleText } from "../profile-policy-rules.utils";
import { StringArrayRuleControl, type ValueSuggestion } from "./string-array-rule-control";

const ALLOWED_RATINGS_KEY = "content.allowedRatings";

function ratingSuggestions(ratings: ContentRatingCatalog | undefined, rule: ProfilePolicyRuleDefinition): ValueSuggestion[] {
	if (rule.key !== ALLOWED_RATINGS_KEY) return (rule.options ?? []).map((value) => ({ value }));
	const counted = new Map((ratings?.ratings ?? []).map((item) => [item.value, item.titleCount] as const));
	const scaleValues = (ratings?.scales ?? []).flatMap((scale) => scale.values);
	const values = [...new Set([...scaleValues, ...counted.keys()])];

	return values.map((value) => {
		const count = counted.get(value);

		return count === undefined ? { value } : { value, count };
	});
}

/** One control per rule type, so a rule a plugin adds renders without a client release. */
export function PolicyRuleControl({
	idPrefix,
	rule,
	value,
	onChange,
	inactive,
	disabled,
	ratings,
}: {
	idPrefix: string;
	rule: ProfilePolicyRuleDefinition;
	value: ProfilePolicyRuleValue;
	onChange: (value: ProfilePolicyRuleValue) => void;
	inactive: boolean;
	disabled: boolean;
	ratings: ContentRatingCatalog | undefined;
}) {
	const id = `${idPrefix}-${rule.key.replaceAll(".", "-")}`;
	const text = ruleText(rule);
	const locked = disabled || inactive;
	const source =
		rule.source === "core" ? null : (
			<Badge variant="outline" size="sm">
				{rule.source}
			</Badge>
		);

	if (rule.type === "boolean") {
		return (
			<Field className="gap-2" data-disabled={inactive || undefined}>
				<div className="flex items-center justify-between gap-4">
					<FieldLabel htmlFor={id} className="flex items-center gap-2">
						{text.label}
						{source}
					</FieldLabel>
					<Switch id={id} checked={value === true} disabled={locked} onCheckedChange={(checked) => onChange(checked)} />
				</div>
				{text.description && <FieldDescription>{text.description}</FieldDescription>}
			</Field>
		);
	}

	return (
		<Field className="gap-2" data-disabled={inactive || undefined}>
			<FieldLabel htmlFor={id} className="flex items-center gap-2">
				{text.label}
				{source}
			</FieldLabel>
			{text.description && <FieldDescription>{text.description}</FieldDescription>}
			{rule.type === "string_array" && (
				<StringArrayRuleControl
					id={id}
					value={Array.isArray(value) ? value : []}
					onChange={onChange}
					suggestions={ratingSuggestions(ratings, rule)}
					scales={rule.key === ALLOWED_RATINGS_KEY ? (ratings?.scales ?? []) : []}
					disabled={locked}
				/>
			)}
			{rule.type === "enum" && (
				<Select
					value={typeof value === "string" ? value : String(rule.default)}
					disabled={locked}
					onValueChange={(next) => {
						if (typeof next === "string") onChange(next);
					}}
				>
					<SelectTrigger id={id} className="w-full max-w-sm" aria-label={text.label}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{(rule.options ?? []).map((option) => (
							<SelectItem key={option} value={option}>
								{option}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
			{rule.type === "number" && (
				<div className="flex max-w-xs items-center gap-2">
					<Input
						id={id}
						type="number"
						inputMode="numeric"
						min={rule.min}
						max={rule.max}
						disabled={locked}
						value={typeof value === "number" ? value : ""}
						onChange={(event) => {
							const next = event.target.valueAsNumber;
							if (Number.isFinite(next)) onChange(next);
						}}
					/>
					{rule.unit && <span className="text-muted-foreground text-sm">{rule.unit}</span>}
				</div>
			)}
			{rule.type === "string" && (
				<Input
					id={id}
					className="max-w-sm"
					disabled={locked}
					maxLength={200}
					value={typeof value === "string" ? value : ""}
					onChange={(event) => onChange(event.target.value)}
				/>
			)}
		</Field>
	);
}
