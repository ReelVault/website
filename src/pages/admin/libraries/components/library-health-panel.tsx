import type { LibraryHealth } from "@reelvault/sdk";
import { RefreshCw, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatDateTime } from "@/utils/format-utils";
import { translateCode } from "@/utils/translate-error";

interface LibraryHealthPanelProps {
	libraryName: string;
	health: LibraryHealth | undefined;
	isValidating: boolean;
	onValidate: () => void;
	onClose: () => void;
}

/** One library's paths as they are now: on disk, watched live or not, and when the library was last scanned. */
export function LibraryHealthPanel({ libraryName, health, isValidating, onValidate, onClose }: LibraryHealthPanelProps) {
	return (
		<AdminSection
			title={m.admin_libraries_health_title({ name: libraryName })}
			description={
				health?.lastScanAt
					? m.admin_libraries_health_last_scan({ date: formatDateTime(health.lastScanAt) })
					: m.admin_libraries_health_never_scanned()
			}
			actions={
				<>
					<Button variant="outline" size="sm" disabled={isValidating} onClick={onValidate}>
						<RefreshCw className={isValidating ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden="true" />
						{m.admin_libraries_health_validate()}
					</Button>
					<Button tone="muted" variant="ghost" size="sm" onClick={onClose}>
						<X className="size-3.5" aria-hidden="true" />
						{m.common_close()}
					</Button>
				</>
			}
		>
			<ul className="flex flex-col gap-2">
				{(health?.paths ?? []).map((path) => (
					<li key={path.pathId} className="border-border flex flex-col gap-2 rounded-lg border p-3">
						<span className="truncate font-mono text-xs" title={path.path}>
							{path.path}
						</span>
						<div className="flex flex-wrap gap-2">
							<Badge variant={path.exists ? "secondary" : "destructive"}>
								{path.exists ? m.admin_libraries_health_present() : m.admin_libraries_health_missing()}
							</Badge>
							<Badge variant={path.watchStatus === "watching" ? "secondary" : "outline"}>
								{path.watchStatus === "watching" ? m.admin_libraries_health_watching() : m.admin_libraries_health_unwatchable()}
							</Badge>
						</div>
						{path.unwatchableCode && (
							<span className="text-muted-foreground text-xs">
								{translateCode(path.unwatchableCode, m.admin_libraries_health_unwatchable_fallback())}
								{path.unwatchableSince ? ` · ${formatDateTime(path.unwatchableSince)}` : ""}
							</span>
						)}
					</li>
				))}
			</ul>
		</AdminSection>
	);
}
