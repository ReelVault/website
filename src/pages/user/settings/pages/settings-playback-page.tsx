import { useCurrentUser } from "@/client/hooks/use-current-profile";

import { PlaybackPreferencesSection } from "../sections/playback-preferences-section";

export default function SettingsPlaybackPage() {
	const { profile } = useCurrentUser();

	if (!profile) return null;

	return <PlaybackPreferencesSection profileId={profile.id} />;
}
