import { ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isPolicyRestricted, type ProfilePolicyFacts, UNRESTRICTED_RATING } from "@/pages/auth/profiles/components/profile-policy.utils";
import { m } from "@/paraglide/messages";

/**
 * Informational only: the policy facts come from bootstrap and the server enforces them.
 * A profile with no restrictions renders nothing.
 */
export function NavbarProfilePolicyHint({ profile }: { profile: ProfilePolicyFacts | null | undefined }) {
	if (!(profile && isPolicyRestricted(profile))) return null;

	const notes: string[] = [];
	if (typeof profile.ratingCeiling === "string" && profile.ratingCeiling !== UNRESTRICTED_RATING) {
		notes.push(m.profile_policy_hint_rating({ rating: profile.ratingCeiling }));
	}
	if (profile.blockPlayback === true) notes.push(m.profile_policy_hint_playback_blocked());
	if (profile.blockProfileCreation === true) notes.push(m.profile_policy_hint_creation_blocked());

	return (
		<span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-1.5 text-xs" title={m.profile_policy_hint_description()}>
			<Badge variant="outline" size="sm">
				<ShieldAlert className="size-3" aria-hidden="true" />
				<span className="ml-1">{m.profile_policy_hint_badge()}</span>
			</Badge>
			{notes.join(" · ")}
		</span>
	);
}
