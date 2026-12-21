import type { ContentRatingCatalog, ProfilePolicy, ProfilePolicyRuleDefinition, UpdateProfilePolicy } from "@reelvault/sdk";
import { Save, Trash2, Users } from "lucide-react";
import { useState } from "react";

import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

import { buildRulesPatch, effectiveRuleValue, isRuleInactive, setDraftRule } from "../profile-policy-rules.utils";
import { PolicyRuleControl } from "./policy-rule-control";

const sourceRank = (source: string) => (source === "core" ? 0 : 1);

/** Core rules first, then each plugin's rules together. */
function groupBySource(rules: readonly ProfilePolicyRuleDefinition[]): Array<[string, ProfilePolicyRuleDefinition[]]> {
	const groups = new Map<string, ProfilePolicyRuleDefinition[]>();
	for (const rule of rules) groups.set(rule.source, [...(groups.get(rule.source) ?? []), rule]);

	return toSorted([...groups.entries()], ([left], [right]) => sourceRank(left) - sourceRank(right) || left.localeCompare(right));
}

export function PolicyCard({
	policy,
	rules,
	ratings,
	onSave,
	onDelete,
	isSaving,
}: {
	policy: ProfilePolicy;
	rules: readonly ProfilePolicyRuleDefinition[];
	ratings: ContentRatingCatalog | undefined;
	onSave: (body: UpdateProfilePolicy) => Promise<unknown>;
	onDelete: () => Promise<unknown>;
	isSaving: boolean;
}) {
	// react-doctor-disable-next-line react-doctor/no-derived-useState -- intentional initial state for form editing
	const [draft, setDraft] = useState({ name: policy.name, description: policy.description ?? "", rules: policy.rules });
	const [lastSaved, setLastSaved] = useState(policy);
	if (policy !== lastSaved) {
		setLastSaved(policy);
		setDraft({ name: policy.name, description: policy.description ?? "", rules: policy.rules });
	}

	const trimmedName = draft.name.trim();
	const description = draft.description.trim();
	const rulesPatch = buildRulesPatch(policy.rules, draft.rules);
	const body: UpdateProfilePolicy = {
		...(trimmedName !== policy.name ? { name: trimmedName } : {}),
		...(description !== (policy.description ?? "") ? { description: description || null } : {}),
		...(Object.keys(rulesPatch).length > 0 ? { rules: rulesPatch } : {}),
	};
	const dirty = Object.keys(body).length > 0;
	const idPrefix = `policy-${policy.id}`;

	return (
		<Card padding="none">
			<section className="flex flex-col gap-6 p-4 sm:p-6">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
					<div className="grid min-w-0 flex-1 gap-4 md:grid-cols-2">
						<Field>
							<FieldLabel htmlFor={`${idPrefix}-name`}>{m.admin_profile_policies_name()}</FieldLabel>
							<Input
								id={`${idPrefix}-name`}
								value={draft.name}
								maxLength={60}
								onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor={`${idPrefix}-description`}>{m.admin_profile_policies_description_label()}</FieldLabel>
							<Textarea
								id={`${idPrefix}-description`}
								value={draft.description}
								maxLength={500}
								rows={1}
								onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
							/>
						</Field>
					</div>
					<div className="flex items-center gap-2">
						<Badge variant="secondary" size="sm">
							<Users className="size-3" aria-hidden="true" />
							{m.admin_profile_policies_profile_count({ count: policy.profileCount })}
						</Badge>
						<ConfirmAction
							trigger={
								<Button variant="destructive" size="sm">
									<Trash2 className="size-4" /> {m.common_delete()}
								</Button>
							}
							title={m.admin_profile_policies_delete_title({ name: policy.name })}
							description={m.admin_profile_policies_delete_description({ count: policy.profileCount })}
							confirmLabel={m.common_delete()}
							onConfirm={onDelete}
						/>
					</div>
				</div>

				{groupBySource(rules).map(([source, group]) => (
					<fieldset key={source} className="flex flex-col gap-5">
						<legend className="text-muted-foreground mb-3 text-xs font-semibold">
							{source === "core" ? m.admin_profile_policies_core_rules() : m.admin_profile_policies_plugin_rules({ plugin: source })}
						</legend>
						{group.map((rule) => (
							<PolicyRuleControl
								key={rule.key}
								idPrefix={idPrefix}
								rule={rule}
								value={effectiveRuleValue(draft.rules, rule)}
								onChange={(value) => setDraft((current) => ({ ...current, rules: setDraftRule(current.rules, rule, value) }))}
								inactive={isRuleInactive(draft.rules, rule, rules)}
								disabled={isSaving}
								ratings={ratings}
							/>
						))}
					</fieldset>
				))}

				<div className="flex justify-end">
					<AsyncButton
						isPending={isSaving}
						pendingLabel={m.common_saving_dots()}
						disabled={!(dirty && trimmedName)}
						onClick={() => detach(onSave(body))}
					>
						<Save className="size-4" />
						{m.common_save()}
					</AsyncButton>
				</div>
			</section>
		</Card>
	);
}
