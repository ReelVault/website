import { cn } from "cn";

import { useProfilePolicies } from "@/client/hooks/use-profiles";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

const NO_POLICY = "none";

/**
 * Picks the administrator-defined policy a profile runs under. The list and the
 * right to change it both come from the server; with no policies defined the
 * control stays out of the form.
 */
export function ProfilePolicySelect({
	id,
	value,
	onChange,
	disabled = false,
	className,
}: {
	id: string;
	value: string | null;
	onChange: (policyId: string | null) => void;
	disabled?: boolean;
	/** Layout of the field's box, for a caller whose column is wider than the default cap. */
	className?: string;
}) {
	const { policies, isLoading, isError, hasData, refetch } = useProfilePolicies();
	if (isLoading) {
		return (
			<Field className={cn("max-w-xl gap-3", className)}>
				<FieldLabel htmlFor={id}>{m.profile_policy_select_label()}</FieldLabel>
				<Select value={value ?? NO_POLICY} disabled>
					<SelectTrigger id={id} className="w-full" aria-label={m.profile_policy_select_label()} aria-busy="true">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={NO_POLICY}>{m.profile_policy_select_none()}</SelectItem>
					</SelectContent>
				</Select>
				<FieldDescription>{m.profile_policy_select_description()}</FieldDescription>
			</Field>
		);
	}

	if (isError && !hasData) {
		return (
			<Field className={cn("max-w-xl gap-3", className)}>
				<FieldLabel>{m.profile_policy_select_label()}</FieldLabel>
				<p className="text-destructive text-sm">{m.profile_policy_select_failed()}</p>
				<Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => detach(refetch())}>
					{m.common_try_again()}
				</Button>
			</Field>
		);
	}

	if (policies.length === 0 && value === null) return null;

	return (
		<Field className={cn("max-w-xl gap-3", className)}>
			<FieldLabel htmlFor={id}>{m.profile_policy_select_label()}</FieldLabel>
			<Select
				value={value ?? NO_POLICY}
				disabled={disabled}
				onValueChange={(next) => {
					if (typeof next === "string") onChange(next === NO_POLICY ? null : next);
				}}
			>
				<SelectTrigger id={id} className="w-full" aria-label={m.profile_policy_select_label()}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={NO_POLICY}>{m.profile_policy_select_none()}</SelectItem>
					{policies.map((policy) => (
						<SelectItem key={policy.id} value={policy.id}>
							{policy.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<FieldDescription>{m.profile_policy_select_description()}</FieldDescription>
		</Field>
	);
}
