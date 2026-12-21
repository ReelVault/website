import type { LucideIcon } from "lucide-react";
import {
	Activity,
	BarChart3,
	Bookmark,
	Building2,
	Clapperboard,
	ClipboardCheck,
	Database,
	Download,
	FileText,
	FileVideo,
	Film,
	FolderTree,
	Hash,
	KeyRound,
	Languages,
	Layers,
	ListChecks,
	PieChart,
	RefreshCw,
	ServerCog,
	Settings,
	ShieldCheck,
	ShieldUser,
	Tag,
	Terminal,
	UserCog,
	Users,
} from "lucide-react";

import { m } from "@/paraglide/messages";

export interface MenuItem {
	name: string;
	href: string;
	icon: LucideIcon;
	/** Id from the server's `navigation.admin` list; unmapped pages stay visible. */
	routeId?: string;
}

export interface MenuGroup {
	id: string;
	group: string;
	items: MenuItem[];
}

let staticMenuGroupsCache: MenuGroup[] | undefined;

/** Built on first use so importing this module runs no `m.*` calls; the result is frozen per document. */
export function getStaticMenuGroups(): MenuGroup[] {
	staticMenuGroupsCache ??= [
		{
			id: "overview",
			group: m.admin_main(),
			items: [
				{ name: m.admin_nav_dashboard(), href: "/admin/dashboard", icon: PieChart, routeId: "admin.dashboard" },
				{ name: m.admin_nav_analytics(), href: "/admin/analytics", icon: BarChart3 },
			],
		},
		{
			id: "catalog",
			group: m.admin_media_catalog(),
			items: [
				{ name: m.admin_nav_libraries(), href: "/admin/libraries", icon: Film, routeId: "admin.libraries" },
				{ name: m.admin_nav_media_files(), href: "/admin/media", icon: FileVideo, routeId: "admin.media" },
				{ name: m.admin_nav_collections(), href: "/admin/collections", icon: Layers },
				{ name: m.admin_nav_subtitles(), href: "/admin/subtitles", icon: Languages },
				{ name: m.admin_nav_video_segments(), href: "/admin/markers", icon: Bookmark },
			],
		},
		{
			id: "metadata",
			group: m.admin_sidebar_metadata(),
			items: [
				{ name: m.admin_nav_metadata(), href: "/admin/metadata", icon: FileText, routeId: "admin.metadata" },
				{ name: m.admin_nav_curation(), href: "/admin/curation", icon: ClipboardCheck },
				{ name: m.admin_nav_providers(), href: "/admin/providers", icon: ServerCog },
				{ name: m.admin_nav_genres(), href: "/admin/genres", icon: Tag },
				{ name: m.admin_nav_keywords(), href: "/admin/keywords", icon: Hash },
				{ name: m.admin_nav_people(), href: "/admin/people", icon: Users },
				{ name: m.admin_companies_word(), href: "/admin/companies", icon: Building2 },
			],
		},
		{
			id: "administration",
			group: m.admin_sidebar_administration(),
			items: [
				{ name: m.admin_nav_users(), href: "/admin/users", icon: UserCog, routeId: "admin.users" },
				{ name: m.admin_profile_policies_heading(), href: "/admin/profile-policies", icon: ShieldUser },
				{ name: m.admin_api_keys_heading(), href: "/admin/api-keys", icon: KeyRound },
				{ name: m.admin_nav_security_audit(), href: "/admin/audit", icon: ShieldCheck, routeId: "admin.audit" },
			],
		},
		{
			id: "operations",
			group: m.admin_sidebar_operations(),
			items: [
				{ name: m.admin_nav_workers(), href: "/admin/worker", icon: ListChecks, routeId: "admin.jobs" },
				{ name: m.admin_downloads_heading(), href: "/admin/downloads", icon: Download },
				{ name: m.admin_nav_trickplay(), href: "/admin/trickplay", icon: Clapperboard },
				{ name: m.admin_nav_derivatives(), href: "/admin/derivatives", icon: FolderTree },
				{ name: m.admin_nav_updates(), href: "/admin/updates", icon: RefreshCw, routeId: "admin.updates" },
			],
		},
		{
			id: "system",
			group: m.admin_sidebar_system(),
			items: [
				{ name: m.admin_nav_server_settings(), href: "/admin/settings", icon: Settings, routeId: "admin.settings" },
				{ name: m.admin_nav_resources_system(), href: "/admin/resources", icon: Activity },
				{ name: m.admin_nav_server_logs(), href: "/admin/logs", icon: Terminal },
				{ name: m.admin_database_heading(), href: "/admin/database", icon: Database, routeId: "admin.backups" },
			],
		},
	];

	return staticMenuGroupsCache;
}
