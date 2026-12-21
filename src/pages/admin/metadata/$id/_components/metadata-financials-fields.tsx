import { DollarSign } from "lucide-react";

import { FormFieldError } from "@/components/form-field-error";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";
import { fieldErrorProps } from "@/utils/form-utils";

import { MetadataLockToggle } from "./metadata-lock-toggle";
import type { MetadataFormState } from "./types";

interface MetadataFinancialsFieldsProps {
	budget: string;
	revenue: string;
	budgetError?: string | undefined;
	revenueError?: string | undefined;
	isLocked: (field: string) => boolean;
	onChange: (field: keyof MetadataFormState, value: string) => void;
	onToggleLock: (field: string) => void;
}

export function MetadataFinancialsFields({
	budget,
	revenue,
	budgetError,
	revenueError,
	isLocked,
	onChange,
	onToggleLock,
}: MetadataFinancialsFieldsProps) {
	return (
		<>
			<div className="flex flex-col gap-1.5">
				<div className="flex items-center justify-between">
					<Label htmlFor="metadata-budget">{m.admin_metadata_budget_usd()}</Label>
					<MetadataLockToggle field="budget" label={m.admin_metadata_budget()} isLocked={isLocked("budget")} onToggle={onToggleLock} />
				</div>
				<InputGroup>
					<InputGroupAddon>
						<DollarSign className="text-muted-foreground size-4" />
					</InputGroupAddon>
					<InputGroupInput
						id="metadata-budget"
						name="budget"
						type="number"
						min={0}
						value={budget}
						onChange={(e) => onChange("budget", e.target.value)}
						placeholder="0"
						{...fieldErrorProps(budgetError, "metadata-budget-error")}
					/>
				</InputGroup>
				<FormFieldError id="metadata-budget-error" error={budgetError} />
			</div>

			<div className="flex flex-col gap-1.5">
				<div className="flex items-center justify-between">
					<Label htmlFor="metadata-revenue">{m.admin_metadata_revenue_usd()}</Label>
					<MetadataLockToggle field="revenue" label={m.admin_metadata_revenue()} isLocked={isLocked("revenue")} onToggle={onToggleLock} />
				</div>
				<InputGroup>
					<InputGroupAddon>
						<DollarSign className="text-muted-foreground size-4" />
					</InputGroupAddon>
					<InputGroupInput
						id="metadata-revenue"
						name="revenue"
						type="number"
						min={0}
						value={revenue}
						onChange={(e) => onChange("revenue", e.target.value)}
						placeholder="0"
						{...fieldErrorProps(revenueError, "metadata-revenue-error")}
					/>
				</InputGroup>
				<FormFieldError id="metadata-revenue-error" error={revenueError} />
			</div>
		</>
	);
}
