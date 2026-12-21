import type { ComponentType } from "react";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface LibraryModeOption {
	value: string;
	label: string;
}

interface LibraryModeSelectProps {
	label: string;
	icon: ComponentType<{ className?: string }>;
	value: string;
	options: readonly LibraryModeOption[];
	onChange: (value: string | null) => void;
}

/** The compact labelled select shared by the per-library storage and trickplay overrides. */
export function LibraryModeSelect({ label, icon: Icon, value, options, onChange }: LibraryModeSelectProps) {
	return (
		<div className="flex flex-col gap-1.5">
			<div className="text-muted-foreground flex items-center gap-1.5 text-xs">
				<Icon className="size-3.5" />
				<span>{label}</span>
			</div>
			<Select value={value} onValueChange={onChange}>
				<SelectTrigger density="compact" aria-label={label} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent className="w-[calc(100vw-4rem)] sm:w-120">
					<SelectGroup>
						{options.map((option) => (
							<SelectItem key={option.value} value={option.value} label={option.label}>
								{option.label}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
		</div>
	);
}
