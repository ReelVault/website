import type { LibraryType } from "@reelvault/sdk";
import { useLocation } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { useLibrariesQuery } from "@/client/hooks/use-libraries";
import { resolvePluginText, usePluginNavPages } from "@/client/hooks/use-plugin-ui";
import { useHiddenPages } from "@/client/hooks/use-profiles";
import { useViewer } from "@/client/hooks/use-viewer";
import { getPluginIcon } from "@/plugin-host/icons";
import { filterHiddenPages } from "@/utils/hidden-pages";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";
import { NAVBAR_LINKS } from "./navbar-links";

/** One menu entry, resolved for the current route. Core entries come first, then plugin pages. */
export interface NavbarEntry {
	href: string;
	label: string;
	Icon: LucideIcon;
	isActive: boolean;
	libraryType?: LibraryType;
}

/**
 * Core links offered to this session. Permission-driven visibility is the
 * server's (`navigation.user` / `navigation.hidden`); the profile's own hidden
 * page preference is still applied locally because it is not an authorization.
 */
export function useVisibleNavbarLinks() {
	const { navigation } = useViewer();
	const hiddenPages = useHiddenPages();
	// Local videos have no entry to open until the server has a library for them.
	const hasLocalVideos = (useLibrariesQuery("local_videos").data?.data.length ?? 0) > 0;

	return filterHiddenPages(NAVBAR_LINKS, hiddenPages)
		.filter((link) => isNavigationEntryVisible(navigation, "user", link.routeId))
		.filter((link) => link.libraryType !== "local_videos" || hasLocalVideos);
}

/** Menu entries shared by the top navbar and the mobile sheet. */
export function useNavbarEntries(): { core: NavbarEntry[]; plugins: NavbarEntry[] } {
	const { pathname } = useLocation();
	const { pages: pluginNavPages } = usePluginNavPages("user");
	const coreLinks = useVisibleNavbarLinks();
	const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

	const core = coreLinks.map(({ label, href, icon, libraryType }) => ({
		href,
		label,
		Icon: icon,
		isActive: isActive(href),
		libraryType,
	}));

	// Renders nothing when no plugin advertises a user page.
	const plugins = pluginNavPages.map((page) => {
		const href = `/plugins/${page.pluginId}/page/${page.path}`;

		return {
			href,
			label: resolvePluginText(page.name, page.defaultLocale),
			Icon: getPluginIcon(page.icon),
			isActive: isActive(href),
		};
	});

	return { core, plugins };
}
