import { AlertTriangle, ListFilter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AdminTabs } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface MediaViewModeToggleProps {
	viewMode: "all" | "audit";
	onViewModeChange: (mode: "all" | "audit") => void;
	total: number;
	/** null until an audit has run in this view: no badge rather than a false "all clear". */
	suspectCount: number | null;
}

function auditBadge(suspectCount: number | null) {
	if (suspectCount === null) return null;
	if (suspectCount > 0) {
		return (
			<Badge variant="destructive" size="compact" className="ml-1">
				{suspectCount}
			</Badge>
		);
	}

	return (
		<Badge variant="success-outline" size="sm" className="ml-1">
			{m.admin_media_audit_zero()}
		</Badge>
	);
}

export function MediaViewModeToggle({ viewMode, onViewModeChange, total, suspectCount }: MediaViewModeToggleProps) {
	return (
		<AdminTabs
			ariaLabel={m.admin_media_view_mode_aria()}
			value={viewMode}
			onValueChange={onViewModeChange}
			items={[
				{
					value: "all",
					label: m.admin_media_all_files(),
					icon: ListFilter,
					badge: (
						<Badge variant="secondary" size="compact" className="ml-1">
							{total}
						</Badge>
					),
				},
				{
					value: "audit",
					label: m.admin_media_match_audit(),
					icon: AlertTriangle,
					badge: auditBadge(suspectCount),
				},
			]}
		/>
	);
}
