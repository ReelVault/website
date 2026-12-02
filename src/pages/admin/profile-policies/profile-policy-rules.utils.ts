import type { ProfilePolicyRuleDefinition, ProfilePolicyRules, ProfilePolicyRuleValue } from "@reelvault/sdk";
import { m } from "@/paraglide/messages";

export type RulesPatch = Record<string, ProfilePolicyRuleValue | null>;

function sameValue(left: ProfilePolicyRuleValue | undefined, right: ProfilePolicyRuleValue | undefined): boolean {
	if (Array.isArray(left) && Array.isArray(right))
		return left.length === right.length && left.every((item, index) => item === right[index]);

	return left === right;
}

/** The value the editor shows: the stored one, or the rule's default. */
export function effectiveRuleValue(rules: ProfilePolicyRules, rule: ProfilePolicyRuleDefinition): ProfilePolicyRuleValue {
	return rules[rule.key] ?? rule.default;
}

/** Sets a rule in a sparse draft; a value equal to the default is dropped, so the policy stores only what it changes. */
export function setDraftRule(
	draft: ProfilePolicyRules,
	rule: ProfilePolicyRuleDefinition,
	value: ProfilePolicyRuleValue,
): ProfilePolicyRules {
	const next = { ...draft };
	if (sameValue(value, rule.default)) {
		return Object.fromEntries(Object.entries(next).filter(([key]) => key !== rule.key));
	}
	next[rule.key] = value;

	return next;
}

/**
 * The PATCH body for `rules`: changed keys take their new value, keys the draft
 * dropped are sent as `null` (back to the default), unchanged keys are left out.
 * Keys of rules that are not defined now (a disabled plugin) stay in the draft,
 * so they are never cleared by accident.
 */
export function buildRulesPatch(stored: ProfilePolicyRules, draft: ProfilePolicyRules): RulesPatch {
	const patch: RulesPatch = {};
	for (const [key, value] of Object.entries(draft)) {
		if (!sameValue(stored[key], value)) patch[key] = value;
	}
	for (const key of Object.keys(stored)) {
		if (!(key in draft)) patch[key] = null;
	}

	return patch;
}

/** A rule whose `dependsOn` switch is off does not apply, so its control is disabled. */
export function isRuleInactive(
	rules: ProfilePolicyRules,
	rule: ProfilePolicyRuleDefinition,
	all: readonly ProfilePolicyRuleDefinition[],
): boolean {
	if (!rule.dependsOn) return false;
	const parent = all.find((candidate) => candidate.key === rule.dependsOn);

	return parent ? effectiveRuleValue(rules, parent) !== true : false;
}

/**
 * The selection "everything up to `value`" on one scale: earlier values of the
 * scale are added, later ones removed, values from other scales are kept.
 */
export function selectUpTo(selected: readonly string[], scale: readonly string[], value: string): string[] {
	const index = scale.indexOf(value);
	if (index < 0) return [...selected];
	const allowed = scale.slice(0, index + 1);
	const scaleSet = new Set(scale);
	const others = selected.filter((item) => !scaleSet.has(item));

	return [...others, ...allowed];
}

interface RuleText {
	label: string;
	description?: string;
}

/** Core rules are translated by key; plugin rules carry their own text; anything else shows its key. */
export function ruleText(rule: ProfilePolicyRuleDefinition): RuleText {
	switch (rule.key) {
		case "content.restrictRatings":
			return { label: m.profile_policy_rule_restrict_ratings(), description: m.profile_policy_rule_restrict_ratings_desc() };
		case "content.allowedRatings":
			return { label: m.profile_policy_rule_allowed_ratings(), description: m.profile_policy_rule_allowed_ratings_desc() };
		case "content.includeUnrated":
			return { label: m.profile_policy_rule_include_unrated(), description: m.profile_policy_rule_include_unrated_desc() };
		case "playback.block":
			return { label: m.profile_policy_rule_block_playback(), description: m.profile_policy_rule_block_playback_desc() };
		case "downloads.block":
			return { label: m.profile_policy_rule_block_downloads(), description: m.profile_policy_rule_block_downloads_desc() };
		case "profiles.blockCreation":
			return { label: m.profile_policy_rule_block_creation(), description: m.profile_policy_rule_block_creation_desc() };
		case "profiles.lockSwitching":
			return { label: m.profile_policy_rule_lock_switching(), description: m.profile_policy_rule_lock_switching_desc() };
		default:
			return { label: rule.label ?? rule.key, ...(rule.description ? { description: rule.description } : {}) };
	}
}

/** Built-in templates are translated by id; a template the client does not know keeps the server's name. */
export function templateName(template: { id: string; name: string }): string {
	switch (template.id) {
		case "kids":
			return m.profile_policy_template_kids();
		case "teens":
			return m.profile_policy_template_teens();
		case "browse-only":
			return m.profile_policy_template_browse_only();
		case "no-downloads":
			return m.profile_policy_template_no_downloads();
		default:
			return template.name;
	}
}
