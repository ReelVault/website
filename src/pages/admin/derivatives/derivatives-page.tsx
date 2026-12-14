import type { TrickplayOrphanDeleteResult, TrickplayStorageMigrationResult } from "@reelvault/sdk";
import { AlertTriangle, CheckCircle2, Clapperboard, FolderTree, HardDrive, RefreshCw, Wand2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useCleanupOrphanTrickplay, useDerivativesSummary, useMigrateTrickplayStorage } from "@/client/hooks/use-admin-derivatives";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection, AdminStatCard } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { translateCode } from "@/utils/translate-error";

const MIGRATION_STATUS_LABELS: Record<TrickplayStorageMigrationResult["items"][number]["status"], () => string> = {
	moved: () => m.admin_derivatives_status_moved(),
	skipped: () => m.admin_derivatives_status_skipped(),
	"dry-run": () => m.admin_derivatives_status_dry_run(),
	failed: () => m.admin_derivatives_status_failed(),
};

export default function AdminDerivativesPage() {
	const { summary, isLoading, isFetching, error, refetch } = useDerivativesSummary();
	const migrate = useMigrateTrickplayStorage();
	const cleanup = useCleanupOrphanTrickplay();
	const [target, setTarget] = useState<"global" | "sidecar">("sidecar");
	const [previewedTarget, setPreviewedTarget] = useState<"global" | "sidecar" | null>(null);
	const [migration, setMigration] = useState<TrickplayStorageMigrationResult>();
	const [orphans, setOrphans] = useState<TrickplayOrphanDeleteResult>();

	const trickplay = summary?.trickplay;
	const cards = trickplay
		? [
				{ key: "generations", label: m.admin_derivatives_generations(), value: trickplay.generations, icon: Clapperboard },
				{ key: "global", label: m.admin_derivatives_global(), value: trickplay.global, icon: HardDrive },
				{ key: "sidecar", label: m.admin_derivatives_sidecar(), value: trickplay.sidecar, icon: FolderTree },
				{ key: "orphans", label: m.admin_derivatives_orphans(), value: trickplay.orphanDirectories, icon: AlertTriangle },
			]
		: [];

	async function previewMigration(): Promise<void> {
		// Record the target the preview was taken for; the result list is only
		// shown while it still matches the selected target.
		setPreviewedTarget(target);
		setMigration(await migrate.mutateAsync({ to: target, dryRun: true }));
	}

	async function applyMigration(): Promise<void> {
		setPreviewedTarget(target);
		setMigration(await migrate.mutateAsync({ to: target }));
	}

	async function previewOrphans(): Promise<void> {
		setOrphans(await cleanup.mutateAsync({ dryRun: true }));
	}

	async function deleteOrphans(): Promise<void> {
		const result = await cleanup.mutateAsync({ paths: orphans?.paths ?? [] });
		// The server echoes the deleted paths back with `dryRun: false`; the
		// preview is spent, so drop it instead of offering the same
		// directories for deletion again.
		if (!result.dryRun) setOrphans(undefined);
	}

	let summaryContent: ReactNode;
	if (isLoading) {
		summaryContent = <AppLoadingState />;
	} else if (error && !summary) {
		summaryContent = <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	} else {
		summaryContent = (
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{cards.map((card) => (
					<AdminStatCard key={card.key} label={card.label} value={card.value} icon={card.icon} tone="default" />
				))}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_derivatives_heading()}
				actions={
					<Button variant="outline" size="sm" disabled={isFetching} onClick={() => detach(refetch())}>
						<RefreshCw className={isFetching ? "size-4 animate-spin" : "size-4"} />
						{m.common_refresh()}
					</Button>
				}
			/>

			{summaryContent}

			<AdminSection title={m.admin_derivatives_migrate_title()}>
				<div className="flex flex-wrap items-end gap-3">
					<div className="flex flex-col gap-1.5">
						<span className="text-muted-foreground text-xs">{m.admin_derivatives_target()}</span>
						<Select
							value={target}
							onValueChange={(value) => {
								if (value === "global" || value === "sidecar") {
									setTarget(value);
									// The previewed results belong to the previous target.
									setPreviewedTarget(null);
									setMigration(undefined);
								}
							}}
						>
							<SelectTrigger density="compact" className="w-44" aria-label={m.admin_derivatives_target()}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectItem value="global">{m.admin_derivatives_global()}</SelectItem>
									<SelectItem value="sidecar">{m.admin_derivatives_sidecar()}</SelectItem>
								</SelectGroup>
							</SelectContent>
						</Select>
					</div>
					<Button variant="outline" size="sm" disabled={migrate.isPending} onClick={() => detach(previewMigration())}>
						{m.admin_derivatives_preview()}
					</Button>
					<ConfirmAction
						trigger={
							<Button size="sm" disabled={migrate.isPending}>
								<Wand2 className="size-4" />
								{m.admin_derivatives_apply()}
							</Button>
						}
						title={m.admin_derivatives_confirm_migrate_title()}
						description={m.admin_derivatives_confirm_migrate_description()}
						onConfirm={() => detach(applyMigration())}
					/>
				</div>
				{migration && previewedTarget === target && (
					<div className="mt-4 flex flex-col gap-1 text-xs">
						<span className="text-muted-foreground">{m.admin_derivatives_result()}</span>
						{migration.items.map((item) => (
							<div key={item.mediaFileId} className="font-mono">
								{`${item.mediaFileId} — ${MIGRATION_STATUS_LABELS[item.status]()}${
									item.code ? ` (${translateCode(item.code, m.admin_derivatives_code_unknown())})` : ""
								}`}
							</div>
						))}
					</div>
				)}
			</AdminSection>

			<AdminSection title={m.admin_derivatives_orphans_title()}>
				<div className="flex flex-wrap items-center gap-3">
					<Button variant="outline" size="sm" disabled={cleanup.isPending} onClick={() => detach(previewOrphans())}>
						{m.admin_derivatives_preview()}
					</Button>
					<ConfirmAction
						trigger={
							<Button size="sm" variant="destructive" disabled={cleanup.isPending || orphans === undefined || orphans.paths.length === 0}>
								{m.admin_derivatives_delete()}
							</Button>
						}
						title={m.admin_derivatives_confirm_delete_title()}
						description={m.admin_derivatives_confirm_delete_description()}
						onConfirm={() => detach(deleteOrphans())}
					/>
					{trickplay && <span className="text-muted-foreground text-xs">{formatFileSize(trickplay.orphanBytes)}</span>}
				</div>
				{orphans && orphans.paths.length > 0 && (
					<div className="mt-4 flex flex-col gap-1 text-xs">
						<span className="text-muted-foreground">{m.admin_derivatives_paths()}</span>
						{orphans.paths.map((path) => (
							<div key={path} className="font-mono break-all">
								{path}
							</div>
						))}
					</div>
				)}
				{trickplay?.withManifest !== undefined && (
					<div className="text-muted-foreground mt-3 flex items-center gap-1.5 text-xs">
						<CheckCircle2 className="size-3.5" />
						{trickplay.withManifest}
					</div>
				)}
			</AdminSection>
		</div>
	);
}
