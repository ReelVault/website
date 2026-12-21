import { DecorAnchor } from "@/components/decor/decor-anchor";
import { Sidebar, SidebarRail } from "@/components/ui/sidebar";

import { AdminSidebarBody } from "./_components/sidebar/admin-sidebar-body";
import { AdminSidebarFooter } from "./_components/sidebar/admin-sidebar-footer";

export function AdminSidebar() {
	return (
		<Sidebar collapsible="icon">
			<div className="hidden md:block">
				<DecorAnchor name="sidebar" />
			</div>
			<AdminSidebarBody />
			<AdminSidebarFooter />
			<SidebarRail />
		</Sidebar>
	);
}
