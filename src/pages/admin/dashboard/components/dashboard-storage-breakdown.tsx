import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Database, Layers } from "lucide-react";
import { AppEmptyState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { fileCountOf, libraryTypeLabel } from "../../libraries/components/library-card-utils";

export function DashboardStorageBreakdown({
	libraries,
	totalMediaFiles,
	totalMediaSize,
}: {
	libraries: LibraryWithRelations[];
	totalMediaFiles: number;
	totalMediaSize: number;
}) {
	return (
		<AdminSection
			title={m.admin_dashboard_library_structure_usage()}
			description={m.admin_dashboard_libraries_summary_desc({ libraries: libraries.length, files: totalMediaFiles })}
			actions={
				<Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/admin/libraries" />}>
					{m.admin_dashboard_manage()}
					<ArrowUpRight className="size-3.5" />
				</Button>
			}
			className="lg:col-span-2"
		>
			{libraries.length === 0 ? (
				<AppEmptyState
					icon={Database}
					title={m.admin_dashboard_no_libraries()}
					description={m.admin_dashboard_add_first_library()}
					className="min-h-0 border-0 py-10"
				/>
			) : (
				<div className="flex flex-col gap-3">
					{libraries.map((lib) => {
						const libCount = fileCountOf(lib);
						const libSize = lib.totalSize ?? 0;
						const percentage = totalMediaSize > 0 ? Math.round((libSize / totalMediaSize) * 100) : 0;

						return (
							<Card key={lib.id} variant="subtle" padding="none">
								<div className="flex flex-col gap-3 p-4">
									<div className="flex items-center justify-between">
										<div className="flex items-center gap-3">
											<div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
												<Layers className="size-4" />
											</div>
											<div>
												<p className="text-foreground text-sm font-bold">{lib.name}</p>
												<p className="text-muted-foreground text-xs">
													{m.admin_libraries_type_summary({
														type: libraryTypeLabel(lib.type),
														items: m.common_items_count({ count: libCount }),
													})}
												</p>
											</div>
										</div>
										<div className="text-right">
											<p className="text-foreground text-sm font-semibold tabular-nums">{formatFileSize(libSize)}</p>
											<p className="text-muted-foreground text-xs">{m.admin_dashboard_percent_of_total({ percentage })}</p>
										</div>
									</div>
									<Progress value={percentage} size="sm" />
								</div>
							</Card>
						);
					})}
				</div>
			)}
		</AdminSection>
	);
}
