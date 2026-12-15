import { CORE_POLICY_RULE_KEYS } from "@reelvault/sdk/common";

/**
 * Bun's `mock.module` registrations are shared by every test file in a run, so
 * files that mock `useCurrentUser` point at the same mutable value instead of
 * overriding each other.
 */
export const currentProfileState: {
	profile: { policyId: string | null; policy: { id: string | null; name: string | null; rules: Record<string, unknown> } } | null;
} = { profile: null };

/** The active profile under a policy that locks switching, as /me returns it. */
export const SWITCH_LOCKED_PROFILE = {
	policyId: "policy-kids",
	policy: { id: "policy-kids", name: "Junior", rules: { [CORE_POLICY_RULE_KEYS.lockSwitching]: true } },
};

/** An active profile without a policy, as /me returns it. */
export const UNRESTRICTED_PROFILE = {
	policyId: null,
	policy: { id: null, name: null, rules: { [CORE_POLICY_RULE_KEYS.lockSwitching]: false } },
};
