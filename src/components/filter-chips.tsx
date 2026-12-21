import { cn } from "cn";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export interface FilterChipOption<T extends string> {
	value: T;
	label: string;
	count?: number;
}

/** One segmented chip row for status/category filters; counts keep the same muted mono style. */
export function FilterChips<T extends string>({
	value,
	options,
	onChange,
	ariaLabel,
	formatCount,
	className,
}: {
	value: T;
	options: ReadonlyArray<FilterChipOption<T>>;
	onChange: (value: T) => void;
	ariaLabel: string;
	formatCount?: (count: number) => string;
	className?: string;
}) {
	const isOptionValue = (candidate: string): candidate is T => options.some((option) => option.value === candidate);

	return (
		<ToggleGroup
			variant="chip"
			size="sm"
			value={[value]}
			aria-label={ariaLabel}
			onValueChange={(next) => {
				const picked = next[0];
				if (picked !== undefined && isOptionValue(picked)) onChange(picked);
			}}
			className={cn("flex-wrap", className)}
		>
			{options.map((option) => (
				<ToggleGroupItem key={option.value} value={option.value}>
					<span>{option.label}</span>
					{option.count !== undefined && (
						<span className="font-mono text-xs opacity-80">{formatCount ? formatCount(option.count) : option.count}</span>
					)}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}
