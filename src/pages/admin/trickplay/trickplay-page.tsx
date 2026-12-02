import { AlertTriangle, CheckCircle2, Clapperboard, Film, HardDrive, RefreshCw, Wand2 } from "lucide-react";
import type { ReactNode } from "react";
import { useArtifactStats, useGenerateAllTrickplay, useTrickplayStats } from "@/client/hooks/use-admin-trickplay";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection, AdminStatCard } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { TrickplayRegenerationSection } from "./trickplay-regeneration-section";

export default function AdminTrickplayPage() {
	const { stats, isLoading, isFetching, error, refetch } = useTrickplayStats();
	const generateAll = useGenerateAllTrickplay();
	const artifactStats = useArtifactStats();

	const cards = stats
		? [
				{ key: "total", label: m.admin_trickplay_total(), value: stats.total, icon: Film, tone: "default" as const },
				{ key: "with", label: m.admin_trickplay_with(), value: stats.withTrickplay, icon: CheckCircle2, tone: "success" as const },
				{
					key: "missing",
					label: m.admin_trickplay_missing(),
					value: stats.missingTrickplay,
					icon: AlertTriangle,
					tone: "warning" as const,
				},
				{
					key: "storage",
					label: m.admin_trickplay_storage(),
					value: `${formatFileSize(stats.storageBytes)} / ${formatFileSize(stats.storageBudgetBytes)}`,
					icon: HardDrive,
					tone: "muted" as const,
				},
			]
		: [];

	let content: ReactNode;
	if (isLoading) {
		content = <AppLoadingState />;
	} else if (error) {
		content = <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	} else {
		content = (
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{cards.map((card) => (
					<AdminStatCard key={card.key} label={card.label} value={card.value} icon={card.icon} tone={card.tone} />
				))}
			</div>
		);
	}

	let artifactContent: ReactNode;
	if (artifactStats.error) {
		artifactContent = <AppErrorState error={artifactStats.error} />;
	} else if (artifactStats.artifacts.length === 0) {
		artifactContent = <AppEmptyState title={m.admin_trickplay_artifacts_none()} className="min-h-0 border-0 p-0" />;
	} else {
		artifactContent = (
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{m.admin_trickplay_owner()}</TableHead>
						<TableHead>{m.admin_trickplay_kind()}</TableHead>
						<TableHead className="text-right">{m.admin_trickplay_count()}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{artifactStats.artifacts.map((row) => (
						<TableRow key={`${row.pluginId}:${row.kind}`}>
							<TableCell size="sm" tone="mono" className="break-all whitespace-normal">
								{row.pluginId}
							</TableCell>
							<TableCell>{row.kind}</TableCell>
							<TableCell tone="mono" className="text-right">
								{row.count}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				icon={Clapperboard}
				eyebrow={m.admin_nav_trickplay()}
				title={m.admin_trickplay_heading()}
				description={m.admin_trickplay_description()}
				actions={
					<div className="flex items-center gap-2">
						<Button variant="outline" size="sm" disabled={isFetching} onClick={() => detach(refetch())}>
							<RefreshCw className={isFetching ? "size-4 animate-spin" : "size-4"} />
							{m.common_refresh()}
						</Button>
						<ConfirmAction
							trigger={
								<Button size="sm" disabled={generateAll.isPending || !stats || stats.missingTrickplay === 0}>
									<Wand2 className="size-4" />
									{m.admin_trickplay_generate_all()}
								</Button>
							}
							title={m.admin_trickplay_generate_all_confirm_title()}
							description={m.admin_trickplay_generate_all_confirm_description()}
							confirmLabel={m.admin_trickplay_generate_all_confirm_action()}
							onConfirm={() => generateAll.mutateAsync()}
						/>
					</div>
				}
			/>

			{content}

			<TrickplayRegenerationSection />

			<AdminSection title={m.admin_trickplay_heading()} description={m.admin_trickplay_section_description()}>
				<p className="text-muted-foreground text-sm">{m.admin_trickplay_hint()}</p>
			</AdminSection>

			<AdminSection title={m.admin_trickplay_artifacts_section()} description={m.admin_trickplay_artifacts_description()}>
				{artifactContent}
			</AdminSection>
		</div>
	);
}
