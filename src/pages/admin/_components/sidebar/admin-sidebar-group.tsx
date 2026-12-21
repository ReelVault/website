import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import type { ReactNode } from "react";

import { useAdminStats } from "@/client/hooks/use-admin-stats";
import {
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";

import type { MenuGroup, MenuItem } from "./admin-sidebar-constants";

function WorkerBadgeLeaf() {
	const { data: stats } = useAdminStats();
	const active = stats?.workers?.active ?? 0;
	if (active <= 0) return null;

	return <SidebarMenuBadge className="text-sidebar-primary ml-auto group-data-[collapsible=icon]:hidden">{active}</SidebarMenuBadge>;
}

function AnalyticsBadgeLeaf() {
	const { data: stats } = useAdminStats();
	const activeSessions = stats?.streaming.activeSessions ?? 0;
	if (activeSessions <= 0) return null;

	return <SidebarMenuBadge className="ml-auto group-data-[collapsible=icon]:hidden">{activeSessions}</SidebarMenuBadge>;
}

function AdminSidebarItem({ item }: { item: MenuItem }) {
	// Boolean selector: this leaf re-executes only when its own active state flips.
	const isActive = useLocation({
		select: (location) => location.pathname === item.href || location.pathname.startsWith(`${item.href}/`),
	});
	const Icon = item.icon;
	let badge: ReactNode = null;
	if (item.href === "/admin/worker") {
		badge = <WorkerBadgeLeaf />;
	} else if (item.href === "/admin/analytics") {
		badge = <AnalyticsBadgeLeaf />;
	}

	return (
		<SidebarMenuItem>
			<SidebarMenuButton
				render={<Link to={item.href} preloadDelay={250} aria-current={isActive ? "page" : undefined} />}
				isActive={isActive}
				tooltip={item.name}
				className="relative"
			>
				{isActive && <div className="bg-sidebar-primary absolute inset-y-0 left-0 w-1 rounded-r-md" />}
				<Icon className={cn("size-4 shrink-0 transition-colors", isActive ? "text-sidebar-primary" : "text-muted-foreground")} />
				<span className="truncate">{item.name}</span>
				{badge}
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}

export function AdminSidebarGroup({ group }: { group: MenuGroup }) {
	return (
		<SidebarGroup>
			<SidebarGroupLabel>{group.group}</SidebarGroupLabel>
			<SidebarGroupContent>
				<SidebarMenu className="gap-1">
					{group.items.map((item) => (
						<AdminSidebarItem key={item.href} item={item} />
					))}
				</SidebarMenu>
			</SidebarGroupContent>
		</SidebarGroup>
	);
}
