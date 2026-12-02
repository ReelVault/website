import { useNavigate } from "@tanstack/react-router";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useDeleteProfile } from "@/client/hooks/use-profiles";
import { writeDocumentCookie } from "@/lib/document-cookie";
import { DangerZoneSection } from "../sections/danger-zone-section";

export default function SettingsDangerPage() {
	const navigate = useNavigate();
	const { profile } = useCurrentUser();
	const deleteProfile = useDeleteProfile();

	if (!profile) return null;

	const handleDeleteProfile = async () => {
		await deleteProfile.mutateAsync(profile.id);
		if (typeof document !== "undefined") {
			writeDocumentCookie("current_profile_id=; Max-Age=0; path=/;");
		}

		await navigate({ to: "/auth/profiles" });
	};

	return <DangerZoneSection profileName={profile.name} onDelete={handleDeleteProfile} />;
}
