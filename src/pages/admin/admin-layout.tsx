import { Link, useLocation } from "@tanstack/react-router";
import { ExternalLink, Home, Zap } from "lucide-react";
import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { useAdminStats } from "@/client/hooks/use-admin-stats";
import { useAdminUpdate } from "@/client/hooks/use-admin-update";
import { useSetupStatus } from "@/client/hooks/use-setup-status";
import { RequireAdmin } from "@/components/auth/require-admin";
import { type Status, StatusBadge } from "@/components/status-badge";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { usePageTitle } from "@/hooks/use-page-title";
import { staticMenuGroups } from "@/pages/admin/_components/sidebar/admin-sidebar-constants";
import { AdminSidebar } from "@/pages/admin/admin-sidebar";
import { m } from "@/paraglide/messages";

/** Only these resource segments have admin routes; anything else falls back to the index. */
const RESOURCE_KEYS = [
	"analytics",
	"api-keys",
	"audit",
	"collections",
	"companies",
	"database",
	"downloads",
	"genres",
	"keywords",
	"libraries",
	"logs",
	"media",
	"markers",
	"metadata",
	"people",
	"plugins",
	"profile-policies",
	"providers",
	"resources",
	"settings",
	"subtitles",
	"trickplay",
	"updates",
	"users",
	"worker",
] as const;

type ResourceKey = (typeof RESOURCE_KEYS)[number];
/** The dashboard lives at the bare /admin index — it is a valid breadcrumb target too. */
type AdminResource = ResourceKey | "dashboard";

function toAdminResource(segment: string): AdminResource {
	return RESOURCE_KEYS.find((key) => key === segment) ?? "dashboard";
}

const ADMIN_RESOURCE_ROUTES: Record<AdminResource, "/admin" | `/admin/${ResourceKey}`> = {
	dashboard: "/admin",
	analytics: "/admin/analytics",
	"api-keys": "/admin/api-keys",
	audit: "/admin/audit",
	collections: "/admin/collections",
	companies: "/admin/companies",
	database: "/admin/database",
	downloads: "/admin/downloads",
	genres: "/admin/genres",
	keywords: "/admin/keywords",
	libraries: "/admin/libraries",
	logs: "/admin/logs",
	media: "/admin/media",
	markers: "/admin/markers",
	metadata: "/admin/metadata",
	people: "/admin/people",
	plugins: "/admin/plugins",
	"profile-policies": "/admin/profile-policies",
	providers: "/admin/providers",
	resources: "/admin/resources",
	settings: "/admin/settings",
	subtitles: "/admin/subtitles",
	trickplay: "/admin/trickplay",
	updates: "/admin/updates",
	users: "/admin/users",
	worker: "/admin/worker",
};

/** Breadcrumb and document-title labels come from the sidebar so the two never drift. */
const sidebarItemLabels = new Map(staticMenuGroups.flatMap((group) => group.items).map((item) => [item.href, item.name] as const));
const resourceLabels: Record<string, string> = {
	...Object.fromEntries(RESOURCE_KEYS.map((key) => [key, sidebarItemLabels.get(`/admin/${key}`) ?? key])),
	dashboard: m.admin_nav_dashboard(),
	// The plugins section is built from the installed plugins, not from the static sidebar items.
	plugins: m.admin_plugin_management(),
};

/** Installed version in the top bar; it turns into a link to the update flow when a newer release exists. */
function AdminVersionStatus() {
	const { status } = useAdminUpdate();
	if (!status) return null;

	const newer = status.serverUpdateAvailable || status.webUpdateAvailable;
	const newerVersion = status.serverLatest?.version ?? status.webLatest?.version ?? "";

	return (
		<Link to="/admin/updates" className="hidden md:inline-flex">
			<StatusBadge
				status={newer ? "warning" : "success"}
				label={newer ? m.admin_updates_update_available({ version: newerVersion }) : m.admin_updates_up_to_date()}
			/>
		</Link>
	);
}

function AdminHeader() {
	const { pathname } = useLocation();
	const setupStatus = useSetupStatus();
	const statsQuery = useAdminStats();
	const { plugins } = useAdminPlugins();

	const segments = pathname.split("/").filter(Boolean);
	const resourceKey = toAdminResource(segments[1] ?? "dashboard");
	const subId = segments[2];
	// Plugin ids are noisy in the breadcrumb — show the display name from the
	// shared plugins cache when the segment is a plugin id.
	let breadcrumbId = subId ?? "";
	if (resourceKey === "plugins" && subId && subId !== "pages") {
		breadcrumbId = plugins.find((plugin) => plugin.id === decodeURIComponent(subId))?.name ?? subId;
	} else if (subId === "new") {
		breadcrumbId = m.admin_common_new();
	} else if (subId && subId.length > 18) {
		breadcrumbId = `${subId.slice(0, 8)}…`;
	}
	usePageTitle(`${resourceLabels[resourceKey] ?? resourceKey} (admin)`);
	// The top bar names the current page on every admin screen, so the page body needs no title row.
	let currentLabel = breadcrumbId;
	if (subId === undefined) currentLabel = resourceLabels[resourceKey] ?? resourceKey;
	else if (subId === "pages") currentLabel = segments[3] ?? m.admin_plugins_singular();

	let apiStatus: Status = "success";
	let apiLabel = m.admin_common_server_online();
	if (setupStatus.isLoading) {
		apiStatus = "pending";
		apiLabel = m.admin_common_checking_api();
	} else if (setupStatus.isError) {
		apiStatus = "error";
		apiLabel = m.admin_nav_api_unavailable();
	} else if (setupStatus.data?.required) {
		apiStatus = "warning";
		apiLabel = m.admin_workers_requires_config();
	}

	const activeWorkers = statsQuery.data?.workers?.active ?? 0;

	return (
		<header className="border-border/80 bg-background/95 sticky top-[var(--announcement-height)] z-(--z-sticky) border-b backdrop-blur-sm">
			<div className="flex min-h-14 items-center justify-between gap-3 px-4 sm:px-6 2xl:px-8">
				<div className="flex min-w-0 items-center gap-3">
					<SidebarTrigger />

					<Breadcrumb>
						<BreadcrumbList>
							{subId !== undefined && (
								<>
									<BreadcrumbItem className="hidden sm:flex">
										<BreadcrumbLink render={<Link to="/admin/dashboard" />}>{m.admin_common_panel()}</BreadcrumbLink>
									</BreadcrumbItem>
									<BreadcrumbSeparator className="hidden sm:flex" />
									<BreadcrumbItem className="hidden sm:flex">
										<BreadcrumbLink render={<Link to={ADMIN_RESOURCE_ROUTES[resourceKey]} />}>
											{resourceLabels[resourceKey] ?? resourceKey}
										</BreadcrumbLink>
									</BreadcrumbItem>
									<BreadcrumbSeparator className="hidden sm:flex" />
								</>
							)}
							<BreadcrumbItem>
								<BreadcrumbPage className="max-w-48 truncate">{currentLabel}</BreadcrumbPage>
							</BreadcrumbItem>
						</BreadcrumbList>
					</Breadcrumb>
				</div>

				<div className="flex items-center gap-2.5">
					{activeWorkers > 0 && (
						<Link
							to="/admin/worker"
							className="border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors md:flex"
						>
							<Zap className="size-3 animate-pulse" />
							<span className="font-semibold tabular-nums">{activeWorkers}</span>
							<span className="text-xs">{m.admin_common_in_background()}</span>
						</Link>
					)}

					<StatusBadge status={apiStatus} label={apiLabel} className="hidden sm:inline-flex" />

					<AdminVersionStatus />

					<Button
						tone="muted"
						variant="ghost"
						size="sm"
						nativeButton={false}
						render={<Link to="/" />}
						title={m.admin_nav_go_to_cinema_app()}
					>
						<Home className="size-3.5" />
						<span className="hidden lg:inline">{m.admin_common_app()}</span>
						<ExternalLink className="size-3 opacity-60" />
					</Button>
				</div>
			</div>
		</header>
	);
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
	return (
		<RequireAdmin>
			<SidebarProvider>
				<AdminSidebar />
				<main className="bg-background min-h-svh w-full min-w-0">
					<AdminHeader />
					<div className="w-full px-4 py-6 sm:px-6 sm:py-8 2xl:px-8">{children}</div>
				</main>
			</SidebarProvider>
		</RequireAdmin>
	);
}
