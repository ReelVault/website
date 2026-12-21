import { useNavigate } from "@tanstack/react-router";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useDeleteProfile } from "@/client/hooks/use-profiles";

import { DangerZoneSection } from "../sections/danger-zone-section";

export default function SettingsDangerPage() {
	const navigate = useNavigate();
	const { profile } = useCurrentUser();
	const deleteProfile = useDeleteProfile();

	if (!profile) return null;

	const handleDeleteProfile = async () => {
		await deleteProfile.mutateAsync(profile.id);
		// `current_profile_id` is HttpOnly; the server invalidates it when the
		// deleted profile is no longer a valid selection.
		await navigate({ to: "/auth/profiles" });
	};

	return <DangerZoneSection profileName={profile.name} onDelete={handleDeleteProfile} />;
}
