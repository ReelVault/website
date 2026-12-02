import { useState } from "react";

/**
 * Better Auth creates the account's first profile on sign-up. The wizard edits
 * that profile instead of adding a second one with the same owner; the synced
 * name is the value the auto-created profile already carries.
 */
export function useProfileName(profiles: ReadonlyArray<{ name: string }>) {
	const [profileName, setProfileName] = useState("");
	const [lastProfiles, setLastProfiles] = useState(profiles);

	if (profiles !== lastProfiles) {
		setLastProfiles(profiles);
		const first = profiles[0];
		if (first && profileName === "") {
			setProfileName(first.name);
		}
	}

	return { profileName, setProfileName };
}
