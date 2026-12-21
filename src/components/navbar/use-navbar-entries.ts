import type { LibraryType } from "@reelvault/sdk";
import type { LucideIcon } from "lucide-react";

import { useLibrariesQuery } from "@/client/hooks/use-libraries";
import { resolvePluginText, usePluginNavPages } from "@/client/hooks/use-plugin-ui";
import { useHiddenPages } from "@/client/hooks/use-profile-preferences";
import { useMeNavigation } from "@/client/hooks/use-viewer";
import { getPluginIcon } from "@/plugin-host/icons";
import { filterHiddenPages } from "@/utils/hidden-pages";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

import { NAVBAR_LINKS } from "./navbar-links";

/** One menu entry. Active state is the router `Link`'s own subscription, not computed here. */
export interface NavbarEntry {
	href: string;
	label: string;
	Icon: LucideIcon;
	libraryType?: LibraryType;
}

/**
 * Core links offered to this session. Permission-driven visibility is the
 * server's (`navigation.user` / `navigation.hidden`); the profile's own hidden
 * page preference is still applied locally because it is not an authorization.
 */
export function useVisibleNavbarLinks() {
	const { navigation } = useMeNavigation();
	const hiddenPages = useHiddenPages();
	// Local videos have no entry to open until the server has a library for them.
	const hasLocalVideos = (useLibrariesQuery("local_videos").data?.data.length ?? 0) > 0;

	return filterHiddenPages(NAVBAR_LINKS, hiddenPages)
		.filter((link) => isNavigationEntryVisible(navigation, "user", link.routeId))
		.filter((link) => link.libraryType !== "local_videos" || hasLocalVideos);
}

/** Menu entries shared by the top navbar and the mobile sheet. Pathname-free by design. */
export function useNavbarEntries(): { core: NavbarEntry[]; plugins: NavbarEntry[] } {
	const { pages: pluginNavPages } = usePluginNavPages("user");
	const coreLinks = useVisibleNavbarLinks();

	const core = coreLinks.map(({ label, href, icon, libraryType }) => ({
		href,
		label,
		Icon: icon,
		libraryType,
	}));

	// Renders nothing when no plugin advertises a user page.
	const plugins = pluginNavPages.map((page) => {
		const href = `/plugins/${page.pluginId}/page/${page.path}`;

		return {
			href,
			label: resolvePluginText(page.name, page.defaultLocale),
			Icon: getPluginIcon(page.icon),
		};
	});

	return { core, plugins };
}
