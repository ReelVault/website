import { FolderOpen, FolderTree, HardDrive, Video } from "lucide-react";
import type { LocalLibraryWithRelations } from "@/client/local-libraries-api";
import { AdminStatCard } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { formatNumber } from "@/utils/format-utils";
import { fileCountOf } from "./library-card-utils";

interface LibraryKpiGridProps {
	libraries: LocalLibraryWithRelations[];
	total: number;
}

export function LibraryKpiGrid({ libraries, total }: LibraryKpiGridProps) {
	let totalMedia = 0;
	let totalSize = 0;
	let totalPaths = 0;

	for (const lib of libraries) {
		totalPaths += lib.paths.length;
		totalMedia += fileCountOf(lib);
		totalSize += lib.totalSize ?? 0;
	}

	return (
		<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<AdminStatCard label={m.admin_libraries_kpi_libraries()} value={`${total}`} icon={FolderOpen} />
			<AdminStatCard label={m.admin_libraries_kpi_indexed_media()} value={formatNumber(totalMedia)} icon={Video} />
			<AdminStatCard label={m.admin_libraries_storage()} value={formatFileSize(totalSize)} icon={HardDrive} />
			<AdminStatCard label={m.admin_libraries_source_directories()} value={`${totalPaths}`} icon={FolderTree} />
		</div>
	);
}
