import { Database, HardDrive, ShieldCheck } from "lucide-react";

import type { useAdminBackups } from "@/client/hooks/use-admin-backups";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminStatCard } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";

export type BackupItem = ReturnType<typeof useAdminBackups>["backups"][number];

interface DatabaseStatsGridProps {
	backups: BackupItem[];
	status: "loading" | "error" | "ready";
}

const SKELETON_KEYS = ["1", "2", "3"] as const;

export function DatabaseStatsGrid({ backups, status }: DatabaseStatsGridProps) {
	if (status === "loading") {
		return (
			<div className="grid gap-3 sm:grid-cols-3">
				{SKELETON_KEYS.map((key) => (
					<Skeleton key={key} className="h-24" />
				))}
			</div>
		);
	}

	const ready = status === "ready";
	const totalSize = ready ? backups.reduce((acc, b) => acc + b.sizeBytes, 0) : 0;

	return (
		<div className="grid gap-3 sm:grid-cols-3">
			<AdminStatCard label={m.admin_database_copies_count()} value={ready ? backups.length : "—"} icon={Database} />
			<AdminStatCard label={m.admin_database_space_used()} value={ready ? formatFileSize(totalSize) : "—"} icon={HardDrive} />
			<AdminStatCard label={m.admin_database_engine_label()} value="SQLite WAL" icon={ShieldCheck} tone="success" />
		</div>
	);
}
