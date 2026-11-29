import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useSpoilerFree } from "@/client/hooks/use-spoiler-free";
import { PreferenceToggle } from "@/components/preference-controls";
import { m } from "@/paraglide/messages";
import { setSpoilerFree } from "@/utils/spoiler-free-preferences";

/** Profile-scoped spoiler choice; the server DTO has no field for it yet. */
export function SpoilerFreePreference() {
	const { profile } = useCurrentUser();
	const spoilerFree = useSpoilerFree();

	if (!profile) return null;

	return (
		<PreferenceToggle
			label={m.settings_spoiler_free()}
			description={m.settings_spoiler_free_desc()}
			checked={spoilerFree}
			onChange={(enabled) => setSpoilerFree(profile.id, enabled)}
		/>
	);
}
