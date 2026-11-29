import { Check, Cloud, HardDrive, Pencil, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { BackupTarget, BackupTargetStatus } from "@/client/admin-backup-targets-api";
import { useAdminBackupTargets } from "@/client/hooks/use-admin-backup-targets";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatDuration } from "@/utils/duration-utils";
import { formatTimeAgo } from "@/utils/format-utils";
import { translateCode } from "@/utils/translate-error";
import { parseTargetsJson, type TargetIssue, targetTemplate } from "./backup-target-utils";

function issueText(issue: TargetIssue): string {
	const code = issue.code;
	if (code === "invalid_json") return m.admin_backup_targets_issue_json();
	if (code === "not_array") return m.admin_backup_targets_issue_array();
	if (code === "duplicate_id") return m.admin_backup_targets_issue_duplicate({ target: issue.target });
	if (code === "invalid_local") return m.admin_backup_targets_issue_local({ target: issue.target });
	if (code === "invalid_s3") return m.admin_backup_targets_issue_s3({ target: issue.target });
	if (code === "invalid_sftp") return m.admin_backup_targets_issue_sftp({ target: issue.target });
	if (code === "invalid_endpoint") return m.admin_backup_targets_issue_endpoint({ target: issue.target });
	if (code === "redacted_secret") return m.admin_backup_targets_issue_secret({ target: issue.target });

	return m.admin_backup_targets_issue_common({ target: issue.target });
}

function StatusRow({ status }: { status: BackupTargetStatus }) {
	return (
		<dl className="text-muted-foreground grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
			<div>
				<dt className="text-foreground font-medium">{m.admin_backup_targets_last_success()}</dt>
				<dd>{formatTimeAgo(status.lastSuccessAt)}</dd>
			</div>
			<div>
				<dt className="text-foreground font-medium">{m.admin_backup_targets_last_run()}</dt>
				<dd>{status.ageMs === null ? m.common_none_lowercase() : formatDuration(Math.floor(status.ageMs / 1000))}</dd>
			</div>
			<div>
				<dt className="text-foreground font-medium">{m.admin_backup_targets_last_failure()}</dt>
				<dd>{formatTimeAgo(status.lastFailureAt)}</dd>
			</div>
			<div>
				<dt className="text-foreground font-medium">{m.admin_backup_targets_last_error()}</dt>
				<dd>{translateCode(status.lastErrorCode, m.common_none_lowercase())}</dd>
			</div>
		</dl>
	);
}

export function TargetFields({ target }: { target: BackupTarget }) {
	if (target.type === "local") {
		return (
			<p className="text-muted-foreground min-w-0 font-mono text-xs break-all">{`${m.admin_backup_targets_field_dir()}: ${target.dir}`}</p>
		);
	}

	if (target.type === "s3") {
		return (
			<div className="text-muted-foreground grid gap-1 font-mono text-xs">
				<p className="break-all">{target.endpoint}</p>
				<p>{[target.bucket, target.region, target.prefix === "" ? m.common_none_lowercase() : target.prefix].join(" · ")}</p>
				<p>{`${target.accessKeyId} · ${m.admin_backup_targets_field_secret()}: ${target.secretAccessKey}`}</p>
			</div>
		);
	}

	return (
		<div className="text-muted-foreground grid gap-1 font-mono text-xs">
			<p>{`${target.host}:${target.port} · ${target.username}`}</p>
			<p className="break-all">{`${target.privateKeyPath} → ${target.remoteDir}`}</p>
			<p className="break-all">{target.knownHostsPath}</p>
		</div>
	);
}

const TYPE_ICON = {
	local: HardDrive,
	s3: Cloud,
	sftp: Server,
} as const;

/** Lists the server's redacted read model; configuration happens through the JSON setting. */
export function BackupTargetsSection() {
	const { targets, targetsQuery, rawSetting, saveTargets, isSavingSettings, testMutation, runMutation } = useAdminBackupTargets();
	const [editorOpen, setEditorOpen] = useState(false);
	const [draft, setDraft] = useState("");
	const parsed = parseTargetsJson(draft);

	const openEditor = () => {
		setDraft(rawSetting);
		setEditorOpen(true);
	};

	const addTemplate = (type: BackupTarget["type"]) => {
		const current = parseTargetsJson(draft).targets;
		setDraft(JSON.stringify([...current, targetTemplate(type)], null, 2));
	};

	let content: ReactNode;
	if (targetsQuery.isLoading) {
		content = (
			<div className="flex flex-col gap-2">
				<Skeleton className="h-16" />
				<Skeleton className="h-16" />
			</div>
		);
	} else if (targetsQuery.isError) {
		content = (
			<AppErrorState
				title={m.admin_backup_targets_failed_to_load()}
				error={targetsQuery.error}
				onRetry={() => detach(targetsQuery.refetch())}
			/>
		);
	} else if (targets.length === 0) {
		content = (
			<AppEmptyState
				title={m.admin_backup_targets_empty()}
				description={m.admin_backup_targets_empty_hint()}
				action={
					<Button onClick={openEditor}>
						<Pencil className="size-3.5" aria-hidden="true" />
						{m.admin_backup_targets_edit_json()}
					</Button>
				}
			/>
		);
	} else {
		content = (
			<div className="flex flex-col gap-3">
				{targets.map(({ target, status }) => {
					const Icon = TYPE_ICON[target.type];
					return (
						<div key={target.id} className="border-border/80 bg-card/60 flex flex-col gap-3 rounded-xl border p-4">
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div className="flex min-w-0 items-center gap-3">
									<div className="border-primary/20 bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg border">
										<Icon className="size-4" aria-hidden="true" />
									</div>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<h3 className="text-foreground font-mono text-sm font-semibold">{target.id}</h3>
											<Badge variant="secondary" size="sm">
												{target.type.toUpperCase()}
											</Badge>
											<Badge variant={target.enabled ? "default" : "outline"} size="sm">
												{target.enabled ? m.admin_backup_targets_enabled() : m.admin_backup_targets_disabled()}
											</Badge>
										</div>
										<p className="text-muted-foreground text-xs">{m.admin_backup_targets_retention({ count: target.retentionCount })}</p>
									</div>
								</div>
								<div className="flex shrink-0 items-center gap-2">
									<AsyncButton
										variant="outline"
										size="sm"
										isPending={testMutation.isPending && testMutation.variables === target.id}
										pendingLabel={m.admin_backup_targets_testing()}
										onClick={() => testMutation.mutate(target.id)}
									>
										<ShieldCheck className="size-3.5" aria-hidden="true" />
										{m.admin_backup_targets_test()}
									</AsyncButton>
									<AsyncButton
										size="sm"
										isPending={runMutation.isPending && runMutation.variables === target.id}
										pendingLabel={m.admin_backup_targets_running()}
										onClick={() => runMutation.mutate(target.id)}
									>
										<RefreshCw className="size-3.5" aria-hidden="true" />
										{m.admin_backup_targets_run()}
									</AsyncButton>
								</div>
							</div>
							<TargetFields target={target} />
							<StatusRow status={status} />
						</div>
					);
				})}
			</div>
		);
	}

	return (
		<section
			className="border-border/80 bg-card/40 flex flex-col gap-4 rounded-xl border p-4 sm:p-5"
			aria-labelledby="backup-targets-heading"
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 id="backup-targets-heading" className="text-foreground text-base font-semibold">
						{m.admin_backup_targets_title()}
					</h2>
					<p className="text-muted-foreground text-xs">{m.admin_backup_targets_description()}</p>
				</div>
				<Button variant="outline" size="sm" onClick={openEditor}>
					<Pencil className="size-3.5" aria-hidden="true" />
					{m.admin_backup_targets_edit_json()}
				</Button>
			</div>

			{content}

			<Dialog open={editorOpen} onOpenChange={setEditorOpen}>
				<DialogContent className="sm:max-w-2xl">
					<DialogHeader className="gap-1.5">
						<DialogTitle>{m.admin_backup_targets_editor_title()}</DialogTitle>
						<DialogDescription>{m.admin_backup_targets_editor_description()}</DialogDescription>
					</DialogHeader>
					<div className="flex flex-col gap-3">
						<Label htmlFor="backup-targets-json">{m.admin_backup_targets_editor_label()}</Label>
						<Textarea
							id="backup-targets-json"
							value={draft}
							onChange={(event) => setDraft(event.target.value)}
							rows={14}
							spellCheck={false}
							aria-invalid={parsed.issues.length > 0}
						/>
						<div className="flex flex-wrap gap-2">
							<Button type="button" variant="outline" size="sm" onClick={() => addTemplate("local")}>
								{m.admin_backup_targets_add_local()}
							</Button>
							<Button type="button" variant="outline" size="sm" onClick={() => addTemplate("s3")}>
								{m.admin_backup_targets_add_s3()}
							</Button>
							<Button type="button" variant="outline" size="sm" onClick={() => addTemplate("sftp")}>
								{m.admin_backup_targets_add_sftp()}
							</Button>
						</div>
						<p className="text-warning text-xs" role="status">
							{m.admin_backup_targets_secret_notice()}
						</p>
						{parsed.issues.map((issue) => (
							<p key={`${issue.code}-${issue.target}`} role="alert" className="text-destructive text-xs">
								{issueText(issue)}
							</p>
						))}
					</div>
					<DialogFooter className="gap-3 border-t sm:justify-between">
						<Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
							{m.common_cancel()}
						</Button>
						<Button
							type="button"
							disabled={parsed.issues.length > 0 || isSavingSettings}
							onClick={() => {
								detach(
									(async () => {
										await saveTargets(parsed.targets);
										setEditorOpen(false);
									})(),
								);
							}}
						>
							{isSavingSettings ? (
								<RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
							) : (
								<Check className="size-3.5" aria-hidden="true" />
							)}
							{m.common_save_changes()}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</section>
	);
}
