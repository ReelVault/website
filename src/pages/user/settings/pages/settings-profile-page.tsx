import { useCurrentUser } from "@/client/hooks/use-current-profile";

import { ProfileInfoSection } from "../sections/profile-info-section";

export default function SettingsProfilePage() {
	const { profile } = useCurrentUser();

	if (!profile) return null;

	return <ProfileInfoSection profile={profile} />;
}
