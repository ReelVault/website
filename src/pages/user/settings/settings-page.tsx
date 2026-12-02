import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useDeleteProfile } from "@/client/hooks/use-profiles";
import { AppEmptyState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { writeDocumentCookie } from "@/lib/document-cookie";
import { m } from "@/paraglide/messages";
import { UserPageHeader } from "../components/user-ui";
import { SettingsSearch } from "./components/settings-search";
import { DangerZoneSection } from "./sections/danger-zone-section";
import { GeneralPreferencesSection } from "./sections/general-preferences-section";
import { PlaybackPreferencesSection } from "./sections/playback-preferences-section";
import { ProfileInfoSection } from "./sections/profile-info-section";
import { matchesUserSettingsSection, type UserSettingsSectionId, userSettingsSections } from "./settings-sections";

export default function UserSettingsPage() {
	const navigate = useNavigate();
	const { profile, isLoading } = useCurrentUser();
	const deleteProfile = useDeleteProfile();
	const [searchQuery, setSearchQuery] = useState("");
	const sections = userSettingsSections();

	const handleDeleteProfile = async () => {
		if (!profile) return;

		await deleteProfile.mutateAsync(profile.id);
		if (typeof document !== "undefined") {
			writeDocumentCookie("current_profile_id=; Max-Age=0; path=/;");
		}

		await navigate({ to: "/auth/profiles" });
	};

	const isVisible = (id: UserSettingsSectionId) => {
		const section = sections.find((entry) => entry.id === id);

		return section === undefined || matchesUserSettingsSection(section, searchQuery);
	};
	const hasVisibleSections = sections.some((section) => matchesUserSettingsSection(section, searchQuery));

	let content: ReactNode;
	if (isLoading) {
		content = <AppLoadingState label={m.user_loading_profile_settings()} />;
	} else if (profile === null) {
		content = <AppEmptyState title={m.user_no_profile_selected()} description={m.user_select_profile_to_edit()} />;
	} else if (hasVisibleSections) {
		content = (
			<div className="flex flex-col gap-8">
				<section aria-label={m.user_settings_section_profile()} hidden={!isVisible("profile")}>
					<ProfileInfoSection profile={profile} />
				</section>
				<section aria-label={m.user_settings_section_general()} hidden={!isVisible("general")}>
					<GeneralPreferencesSection profileId={profile.id} />
				</section>
				<section id="settings-player" aria-label={m.user_settings_section_playback()} hidden={!isVisible("playback")}>
					<PlaybackPreferencesSection profileId={profile.id} />
				</section>
				<section aria-label={m.user_settings_section_danger()} hidden={!isVisible("danger")}>
					<DangerZoneSection profileName={profile.name} onDelete={handleDeleteProfile} />
				</section>
			</div>
		);
	} else {
		content = (
			<AppEmptyState
				title={m.user_settings_search_empty_title()}
				description={m.user_settings_search_empty_desc()}
				action={
					<Button type="button" variant="outline" onClick={() => setSearchQuery("")}>
						{m.user_settings_search_clear()}
					</Button>
				}
			/>
		);
	}

	return (
		<div className="relative flex flex-col gap-8">
			<UserPageHeader eyebrow={m.user_settings_eyebrow()} title={m.user_profile_page_title()} description={m.user_tune_profile_hint()} />

			<div className="flex flex-col gap-2">
				<label htmlFor="user-settings-search" className="text-muted-foreground text-xs font-medium">
					{m.user_settings_search_label()}
				</label>
				<SettingsSearch value={searchQuery} onChange={setSearchQuery} />
			</div>

			{content}
		</div>
	);
}
