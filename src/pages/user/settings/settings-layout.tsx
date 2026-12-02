import { Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { AppEmptyState, AppLoadingState } from "@/components/app-states";
import { m } from "@/paraglide/messages";
import { UserPageHeader } from "../components/user-ui";
import { SettingsSearch } from "./components/settings-search";
import { SettingsSubNav } from "./components/settings-sub-nav";

/** Shared frame for every settings page: header, search and section navigation, then the active section. */
export default function UserSettingsLayout() {
	const { profile, isLoading } = useCurrentUser();
	const [searchQuery, setSearchQuery] = useState("");

	let content: React.ReactNode;
	if (isLoading) {
		content = <AppLoadingState label={m.user_loading_profile_settings()} />;
	} else if (profile === null) {
		content = <AppEmptyState title={m.user_no_profile_selected()} description={m.user_select_profile_to_edit()} />;
	} else {
		content = (
			<div className="grid gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
				<aside className="flex flex-col gap-4">
					<label htmlFor="user-settings-search" className="text-muted-foreground text-xs font-medium">
						{m.user_settings_search_label()}
					</label>
					<SettingsSearch value={searchQuery} onChange={setSearchQuery} />
					<SettingsSubNav query={searchQuery} />
				</aside>
				{/* Settings are forms, not grids: cap the column so the panel does not stretch across a 2K screen. */}
				<div className="max-w-4xl min-w-0">
					<Outlet />
				</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-10">
			<UserPageHeader title={m.user_profile_page_title()} description={m.user_tune_profile_hint()} />

			{content}
		</div>
	);
}
