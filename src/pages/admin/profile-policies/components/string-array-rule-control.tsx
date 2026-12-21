import { Plus, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { m } from "@/paraglide/messages";

import { selectUpTo } from "../profile-policy-rules.utils";

const NO_SCALES: ReadonlyArray<{ id: string; values: readonly string[] }> = [];

export interface ValueSuggestion {
	value: string;
	/** Titles in the catalog with this value, when the server counted them. */
	count?: number;
}

/**
 * A list of free values. Suggestions toggle with one click; ordered scales add
 * an "up to" shortcut; any other value can be typed in, so a rating system the
 * server does not know (FSK, BBFC, a house scale) works the same way.
 */
export function StringArrayRuleControl({
	id,
	value,
	onChange,
	suggestions,
	scales = NO_SCALES,
	disabled,
}: {
	id: string;
	value: readonly string[];
	onChange: (value: string[]) => void;
	suggestions: readonly ValueSuggestion[];
	scales?: ReadonlyArray<{ id: string; values: readonly string[] }>;
	disabled: boolean;
}) {
	const [custom, setCustom] = useState("");
	const selected = new Set(value);
	const suggested = new Set(suggestions.map((item) => item.value));
	const extra = value.filter((item) => !suggested.has(item));

	const toggle = (item: string) => onChange(selected.has(item) ? value.filter((entry) => entry !== item) : [...value, item]);
	const addCustom = () => {
		const trimmed = custom.trim();
		if (trimmed && !selected.has(trimmed)) onChange([...value, trimmed]);
		setCustom("");
	};

	return (
		<div className="flex flex-col gap-3">
			{scales.map((scale) => (
				<div key={scale.id} className="flex flex-wrap items-center gap-1.5">
					<span className="text-muted-foreground mr-1 text-xs">{m.profile_policy_up_to()}</span>
					{scale.values.map((item) => (
						<Button
							key={item}
							type="button"
							size="xs"
							variant="ghost"
							disabled={disabled}
							onClick={() => onChange(selectUpTo(value, scale.values, item))}
						>
							{item}
						</Button>
					))}
				</div>
			))}
			<div className="flex flex-wrap gap-1.5">
				{suggestions.map((item) => (
					<Button
						key={item.value}
						type="button"
						size="xs"
						variant={selected.has(item.value) ? "default" : "outline"}
						aria-pressed={selected.has(item.value)}
						disabled={disabled}
						onClick={() => toggle(item.value)}
					>
						{item.value}
						{item.count !== undefined && <span className="opacity-70">{item.count}</span>}
					</Button>
				))}
				{extra.map((item) => (
					<Button key={item} type="button" size="xs" variant="default" disabled={disabled} onClick={() => toggle(item)}>
						{item}
						<X className="size-3" aria-hidden="true" />
					</Button>
				))}
			</div>
			<div className="flex max-w-sm gap-2">
				<Input
					id={id}
					value={custom}
					disabled={disabled}
					maxLength={200}
					placeholder={m.profile_policy_add_value()}
					aria-label={m.profile_policy_add_value()}
					onChange={(event) => setCustom(event.target.value)}
					onKeyDown={(event) => {
						if (event.key !== "Enter") return;
						event.preventDefault();
						addCustom();
					}}
				/>
				<Button
					type="button"
					variant="outline"
					size="icon"
					disabled={disabled || !custom.trim()}
					onClick={addCustom}
					aria-label={m.profile_policy_add_value()}
				>
					<Plus className="size-4" />
				</Button>
			</div>
		</div>
	);
}
