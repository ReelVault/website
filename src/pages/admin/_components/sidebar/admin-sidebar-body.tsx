import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useState } from "react";

import { usePluginPages, usePluginSlots } from "@/client/hooks/use-plugin-ui";
import { usePlugins } from "@/client/hooks/use-plugins";
import { useMeNavigation, useMePermissions } from "@/client/hooks/use-viewer";
import { Logo } from "@/components/logo";
import { SidebarContent, SidebarHeader, SidebarInput, SidebarSeparator } from "@/components/ui/sidebar";
import { m } from "@/paraglide/messages";
import { findLast } from "@/utils/compat";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

import { getStaticMenuGroups, type MenuGroup } from "./admin-sidebar-constants";
import { AdminSidebarGroup } from "./admin-sidebar-group";
import { AdminSidebarPluginsGroup } from "./admin-sidebar-plugins-group";

/**
 * Admin sidebar body + search field in one — query, filtering and section
 * state live here so per-keystroke input does not re-render the sidebar shell.
 */
export function AdminSidebarBody() {
	const { navigation } = useMeNavigation();
	const { hasPermission } = useMePermissions();
	const { plugins } = usePlugins();
	const [searchQuery, setSearchQuery] = useState("");
	const [pluginsOpen, setPluginsOpen] = useState(true);

	const { pages: pluginPages } = usePluginPages();
	const adminPagePluginIds = new Set(
		pluginPages.filter((page) => page.nav === "admin" || page.adminOnly === true).map((page) => page.pluginId),
	);
	const activePluginsWithViews = plugins.filter((p) => p.state === "enabled" && adminPagePluginIds.has(p.id));
	const { contributions: pluginSidebarLinks } = usePluginSlots("admin-sidebar-plugin-section");
	const q = searchQuery.toLowerCase().trim();

	const allStaticMenuGroups = getStaticMenuGroups();
	const permittedGroups = allStaticMenuGroups
		.map((group) => ({ ...group, items: group.items.filter((item) => isNavigationEntryVisible(navigation, "admin", item.routeId)) }))
		.filter((group) => group.items.length > 0);
	const filteredStaticGroups = !q
		? permittedGroups
		: permittedGroups.reduce<MenuGroup[]>((acc, group) => {
				const items = group.items.filter((i) => i.name.toLowerCase().includes(q) || i.href.toLowerCase().includes(q));
				if (items.length > 0) {
					acc.push({ ...group, items });
				}

				return acc;
			}, []);

	const isPluginsMainMatch = !q || "plugins".includes(q);
	const filteredPluginPages = !q
		? activePluginsWithViews
		: activePluginsWithViews.filter((plugin) => plugin.name.toLowerCase().includes(q) || plugin.description?.toLowerCase().includes(q));

	const canManagePlugins = hasPermission("plugin.manage") && isNavigationEntryVisible(navigation, "admin", "admin.plugins");
	const showPluginsSection = canManagePlugins && (isPluginsMainMatch || filteredPluginPages.length > 0);
	const hasAnyResults = filteredStaticGroups.length > 0 || showPluginsSection;

	// Plugins sit after "operations"; while a search hides that group they follow the
	// nearest visible group before it, or lead the list, so a plugin match always shows.
	const operationsIndex = allStaticMenuGroups.findIndex((group) => group.id === "operations");
	const pluginsAnchorId = findLast(
		filteredStaticGroups,
		(group) => allStaticMenuGroups.findIndex((candidate) => candidate.id === group.id) <= operationsIndex,
	)?.id;
	const pluginsSection = showPluginsSection ? (
		<>
			<SidebarSeparator />
			<AdminSidebarPluginsGroup
				isPluginsMainMatch={isPluginsMainMatch}
				filteredPluginPages={filteredPluginPages}
				pluginSidebarLinksCount={pluginSidebarLinks.length}
				activePluginsWithViewsCount={activePluginsWithViews.length}
				pluginsOpen={pluginsOpen}
				setPluginsOpen={setPluginsOpen}
				hasQuery={Boolean(q)}
			/>
		</>
	) : null;

	const handleClearSearch = () => setSearchQuery("");
	const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setSearchQuery(event.target.value);
	};

	return (
		<>
			<SidebarHeader size="comfortable" className="gap-3 border-b">
				<Link to="/" className="flex items-center justify-center">
					<Logo className="h-7 w-auto" />
				</Link>
				<div className="relative group-data-[collapsible=icon]:hidden">
					<SidebarInput
						placeholder={m.admin_sidebar_search_placeholder()}
						aria-label={m.admin_sidebar_search_placeholder()}
						value={searchQuery}
						onChange={handleSearchChange}
						leadingIcon
					/>
					<Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
					<button
						type="button"
						aria-label={m.components_search_clear()}
						onClick={handleClearSearch}
						className="text-muted-foreground hover:text-foreground absolute top-2.5 right-2.5 p-0.5 transition-colors"
					>
						<X className="size-4" />
					</button>
				</div>
			</SidebarHeader>

			<SidebarContent size="comfortable" className="gap-2">
				{hasAnyResults ? (
					<>
						{pluginsAnchorId === undefined && pluginsSection}
						{filteredStaticGroups.map((group, groupIndex) => (
							<div key={group.id}>
								<AdminSidebarGroup group={group} />
								{group.id === pluginsAnchorId && pluginsSection}
								{groupIndex < filteredStaticGroups.length - 1 && <SidebarSeparator />}
							</div>
						))}
					</>
				) : (
					<div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
						<Search className="text-muted-foreground/50 size-5" />
						<p className="text-muted-foreground text-xs">{m.admin_sidebar_no_results({ searchQuery })}</p>
					</div>
				)}
			</SidebarContent>
		</>
	);
}
