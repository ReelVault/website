import type { ContentRatingCatalog, ProfilePolicyRuleDefinition, ProfilePolicyRuleValue } from "@reelvault/sdk";
import { CORE_POLICY_RULE_KEYS } from "@reelvault/sdk/common/profile-policy.constants";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import { ruleText } from "../profile-policy-rules.utils";
import { StringArrayRuleControl, type ValueSuggestion } from "./string-array-rule-control";

type RuleText = ReturnType<typeof ruleText>;

function ratingSuggestions(ratings: ContentRatingCatalog | undefined, rule: ProfilePolicyRuleDefinition): ValueSuggestion[] {
	if (rule.key !== CORE_POLICY_RULE_KEYS.allowedRatings) return (rule.options ?? []).map((value) => ({ value }));
	const counted = new Map((ratings?.ratings ?? []).map((item) => [item.value, item.titleCount] as const));
	const scaleValues = (ratings?.scales ?? []).flatMap((scale) => scale.values);
	const values = [...new Set([...scaleValues, ...counted.keys()])];

	return values.map((value) => {
		const count = counted.get(value);

		return count === undefined ? { value } : { value, count };
	});
}

interface RuleProps {
	id: string;
	text: RuleText;
	source: ReactNode;
	locked: boolean;
	inactive: boolean;
	value: ProfilePolicyRuleValue;
	onChange: (value: ProfilePolicyRuleValue) => void;
}

function RuleLabel({ id, text, source }: Pick<RuleProps, "id" | "text" | "source">) {
	return (
		<FieldLabel htmlFor={id} className="flex items-center gap-2">
			{text.label}
			{source}
		</FieldLabel>
	);
}

function BooleanRule({ id, text, source, locked, inactive, value, onChange }: RuleProps) {
	return (
		<Field className="gap-2" data-disabled={inactive || undefined}>
			<div className="flex items-center justify-between gap-4">
				<RuleLabel id={id} text={text} source={source} />
				<Switch id={id} checked={value === true} disabled={locked} onCheckedChange={(checked) => onChange(checked)} />
			</div>
			{text.description && <FieldDescription>{text.description}</FieldDescription>}
		</Field>
	);
}

function StringArrayInput({
	id,
	rule,
	value,
	onChange,
	locked,
	ratings,
}: Pick<RuleProps, "id" | "value" | "onChange" | "locked"> & {
	rule: ProfilePolicyRuleDefinition;
	ratings: ContentRatingCatalog | undefined;
}) {
	return (
		<StringArrayRuleControl
			id={id}
			value={Array.isArray(value) ? value : []}
			onChange={onChange}
			suggestions={ratingSuggestions(ratings, rule)}
			scales={rule.key === CORE_POLICY_RULE_KEYS.allowedRatings ? (ratings?.scales ?? []) : []}
			disabled={locked}
		/>
	);
}

function EnumInput({
	id,
	rule,
	value,
	onChange,
	locked,
	label,
}: Pick<RuleProps, "id" | "value" | "onChange" | "locked"> & {
	rule: ProfilePolicyRuleDefinition;
	label: RuleText["label"];
}) {
	return (
		<Select
			value={typeof value === "string" ? value : String(rule.default)}
			disabled={locked}
			onValueChange={(next) => {
				if (typeof next === "string") onChange(next);
			}}
		>
			<SelectTrigger id={id} className="w-full max-w-sm" aria-label={label}>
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
	);
}

function NumberInput({
	id,
	rule,
	value,
	onChange,
	locked,
}: Pick<RuleProps, "id" | "value" | "onChange" | "locked"> & { rule: ProfilePolicyRuleDefinition }) {
	return (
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
	);
}

function StringInput({ id, value, onChange, locked }: Pick<RuleProps, "id" | "value" | "onChange" | "locked">) {
	return (
		<Input
			id={id}
			className="max-w-sm"
			disabled={locked}
			maxLength={200}
			value={typeof value === "string" ? value : ""}
			onChange={(event) => onChange(event.target.value)}
		/>
	);
}

function RuleFields({
	id,
	text,
	source,
	locked,
	inactive,
	value,
	onChange,
	rule,
	ratings,
}: RuleProps & { rule: ProfilePolicyRuleDefinition; ratings: ContentRatingCatalog | undefined }) {
	return (
		<Field className="gap-2" data-disabled={inactive || undefined}>
			<RuleLabel id={id} text={text} source={source} />
			{text.description && <FieldDescription>{text.description}</FieldDescription>}
			{rule.type === "string_array" && (
				<StringArrayInput id={id} rule={rule} value={value} onChange={onChange} locked={locked} ratings={ratings} />
			)}
			{rule.type === "enum" && <EnumInput id={id} rule={rule} value={value} onChange={onChange} locked={locked} label={text.label} />}
			{rule.type === "number" && <NumberInput id={id} rule={rule} value={value} onChange={onChange} locked={locked} />}
			{rule.type === "string" && <StringInput id={id} value={value} onChange={onChange} locked={locked} />}
		</Field>
	);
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
	const shared = { id, text, source, locked, inactive, value, onChange };

	if (rule.type === "boolean") return <BooleanRule {...shared} />;

	return <RuleFields {...shared} rule={rule} ratings={ratings} />;
}
