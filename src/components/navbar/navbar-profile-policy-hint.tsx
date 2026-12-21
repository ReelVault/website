import type { EffectiveProfilePolicy } from "@reelvault/sdk";
import { CORE_POLICY_RULE_KEYS } from "@reelvault/sdk/common/profile-policy.constants";
import { ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

/**
 * Informational only: the policy comes from bootstrap and the server enforces it.
 * An unrestricted profile renders nothing.
 */
export function NavbarProfilePolicyHint({ policy }: { policy: EffectiveProfilePolicy | null | undefined }) {
	if (!policy?.id) return null;

	const { rules } = policy;
	const notes: string[] = [];
	if (rules[CORE_POLICY_RULE_KEYS.restrictRatings] === true) notes.push(m.profile_policy_hint_ratings_limited());
	if (rules[CORE_POLICY_RULE_KEYS.blockPlayback] === true) notes.push(m.profile_policy_hint_playback_blocked());
	if (rules[CORE_POLICY_RULE_KEYS.blockDownloads] === true) notes.push(m.profile_policy_hint_downloads_blocked());
	if (rules[CORE_POLICY_RULE_KEYS.blockProfileCreation] === true) notes.push(m.profile_policy_hint_creation_blocked());

	return (
		<span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-1.5 text-xs" title={m.profile_policy_hint_description()}>
			<Badge variant="outline" size="sm" className="max-w-full">
				<ShieldCheck className="size-3" aria-hidden="true" />
				<span className="ml-1 truncate">{policy.name}</span>
			</Badge>
			{notes.join(" · ")}
		</span>
	);
}
