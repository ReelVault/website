import { useCurrentUser } from "@/client/hooks/use-current-profile";

import { GeneralPreferencesSection } from "../sections/general-preferences-section";

export default function SettingsGeneralPage() {
	const { profile } = useCurrentUser();

	if (!profile) return null;

	return <GeneralPreferencesSection profileId={profile.id} />;
}
