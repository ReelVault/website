import { Link } from "@tanstack/react-router";
import type { reelvault } from "@/client/client";
import { CopyIcon } from "@/components/copy-icon";
import { Badge } from "@/components/ui/badge";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { formatFullDateTime, formatTimeAgo } from "@/utils/format-utils";
import { auditResourceTypeLabel } from "../audit-entry-label";

export type AuditEntryItem = NonNullable<Awaited<ReturnType<typeof reelvault.admin.getAudit>>["data"]>[number];

export function AuditDetailInspector({ entry }: { entry: AuditEntryItem }) {
	const resourceCopy = useCopyToClipboard();
	const actorCopy = useCopyToClipboard();
	const ipCopy = useCopyToClipboard();
	const beforeSnapshot = entry.before !== undefined ? JSON.stringify(entry.before, null, 2) : "";
	const afterSnapshot = entry.after !== undefined ? JSON.stringify(entry.after, null, 2) : "";

	const renderResourceLink = () => {
		if (!entry.resourceId) return null;

		if (entry.resourceType === "metadata") {
			return (
				<Link to="/admin/metadata/$id" params={{ id: entry.resourceId }} className="text-primary font-mono hover:underline">
					{entry.resourceName ?? `${entry.resourceId.slice(0, 10)}…`}
				</Link>
			);
		}

		if (entry.resourceType === "media_file") {
			return (
				<Link to="/admin/media/$id" params={{ id: entry.resourceId }} className="text-primary font-mono hover:underline">
					{entry.resourceName ?? `${entry.resourceId.slice(0, 10)}…`}
				</Link>
			);
		}

		if (entry.resourceType === "collection") {
			return (
				<Link to="/admin/collections/$id" params={{ id: entry.resourceId }} className="text-primary font-mono hover:underline">
					{entry.resourceName ?? `${entry.resourceId.slice(0, 10)}…`}
				</Link>
			);
		}

		if (entry.resourceType === "user") {
			return (
				<Link to="/admin/users/$id" params={{ id: entry.resourceId }} className="text-primary font-mono hover:underline">
					{entry.resourceName ?? `${entry.resourceId.slice(0, 10)}…`}
				</Link>
			);
		}

		if (entry.resourceType === "library") {
			return (
				<Link to="/admin/libraries" className="text-primary font-mono hover:underline">
					{entry.resourceName ?? `${entry.resourceId.slice(0, 10)}…`}
				</Link>
			);
		}

		return <span className="text-foreground font-mono">{entry.resourceName ?? `${entry.resourceId.slice(0, 10)}…`}</span>;
	};

	return (
		<div className="border-border bg-muted/15 flex flex-col gap-4 border-t p-4 text-xs">
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<div className="border-border/80 bg-background/60 flex flex-col gap-1 rounded-xl border p-3">
					<span className="text-muted-foreground text-xs font-medium">{m.admin_audit_resource()}</span>
					<div className="flex flex-wrap items-center gap-1.5">
						<Badge variant="outline" title={entry.resourceType}>
							{auditResourceTypeLabel(entry.resourceType)}
						</Badge>
						{renderResourceLink()}
					</div>
					{entry.resourceId && (
						<div className="text-muted-foreground flex items-center gap-1 font-mono text-xs">
							<span className="block truncate">{m.common_id_label({ id: entry.resourceId })}</span>
							<button
								type="button"
								onClick={() => {
									const { resourceId } = entry;
									if (resourceId !== null) detach(() => resourceCopy.copy(resourceId, m.admin_audit_resource_id()));
								}}
								className="hover:text-foreground pointer-coarse:-my-3.5 pointer-coarse:inline-flex pointer-coarse:size-10 pointer-coarse:items-center pointer-coarse:justify-center"
								title={m.admin_audit_copy_resource_id()}
							>
								<CopyIcon copied={resourceCopy.hasCopied} className="size-3" copiedClassName="text-primary" />
							</button>
						</div>
					)}
				</div>

				<div className="border-border/80 bg-background/60 flex flex-col gap-1 rounded-xl border p-3">
					<span className="text-muted-foreground text-xs font-medium">{m.admin_audit_actor_word()}</span>
					{entry.actorUserId ? (
						<div className="flex flex-col gap-0.5">
							<Link to="/admin/users/$id" params={{ id: entry.actorUserId }} className="text-primary block font-semibold hover:underline">
								{m.admin_audit_actor_user_named({ id: entry.actorUserId.slice(0, 8) })}
							</Link>
							<div className="text-muted-foreground flex items-center gap-1 font-mono text-xs">
								<span className="block truncate">{entry.actorUserId}</span>
								<button
									type="button"
									onClick={() => {
										const { actorUserId } = entry;
										if (actorUserId !== null) detach(() => actorCopy.copy(actorUserId, m.admin_audit_actor_id()));
									}}
									className="hover:text-foreground pointer-coarse:-my-3.5 pointer-coarse:inline-flex pointer-coarse:size-10 pointer-coarse:items-center pointer-coarse:justify-center"
									title={m.admin_audit_copy_actor_id()}
								>
									<CopyIcon copied={actorCopy.hasCopied} className="size-3" copiedClassName="text-primary" />
								</button>
							</div>
						</div>
					) : (
						<p className="text-muted-foreground font-medium">{m.admin_audit_system_job()}</p>
					)}
				</div>

				<div className="border-border/80 bg-background/60 flex flex-col gap-1 rounded-xl border p-3">
					<span className="text-muted-foreground text-xs font-medium">{m.admin_audit_client_and_network()}</span>
					<div className="flex flex-col gap-0.5">
						{entry.ipAddress ? (
							<div className="text-foreground flex items-center gap-1 font-mono">
								<span>{m.admin_audit_ip_display({ ip: entry.ipAddress })}</span>
								<button
									type="button"
									onClick={() => {
										const { ipAddress } = entry;
										if (ipAddress !== null) detach(() => ipCopy.copy(ipAddress, m.admin_audit_ip_word()));
									}}
									className="hover:text-foreground pointer-coarse:-my-3.5 pointer-coarse:inline-flex pointer-coarse:size-10 pointer-coarse:items-center pointer-coarse:justify-center"
									title={m.admin_audit_copy_ip()}
								>
									<CopyIcon copied={ipCopy.hasCopied} className="size-3" copiedClassName="text-primary" />
								</button>
							</div>
						) : (
							<span className="text-muted-foreground">{m.admin_audit_local_no_ip()}</span>
						)}
						{entry.requestId && (
							<span className="text-muted-foreground block truncate font-mono text-xs" title={entry.requestId}>
								{m.admin_audit_request_id_display({ id: entry.requestId.slice(0, 12) })}
							</span>
						)}
					</div>
				</div>

				<div className="border-border/80 bg-background/60 flex flex-col gap-1 rounded-xl border p-3">
					<span className="text-muted-foreground text-xs font-medium">{m.admin_audit_operation_time()}</span>
					<p className="text-foreground font-medium">{formatFullDateTime(entry.createdAt)}</p>
					<p className="text-muted-foreground text-xs">{formatTimeAgo(entry.createdAt)}</p>
				</div>
			</div>

			{entry.userAgent && (
				<div className="border-border/60 bg-background/40 text-muted-foreground rounded-lg border px-3 py-2 text-xs">
					<span className="text-foreground font-semibold">{m.admin_audit_user_agent_label()}</span> {entry.userAgent}
				</div>
			)}

			{(beforeSnapshot || afterSnapshot) && (
				<div className="grid gap-3 sm:grid-cols-2">
					{beforeSnapshot && (
						<div className="flex flex-col gap-1.5">
							<span className="text-muted-foreground text-xs font-semibold">{m.admin_audit_state_before_change()}</span>
							<pre className="border-border/80 bg-background/80 text-muted-foreground max-h-60 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed">
								{beforeSnapshot}
							</pre>
						</div>
					)}
					{afterSnapshot && (
						<div className="flex flex-col gap-1.5">
							<span className="text-muted-foreground text-xs font-semibold">{m.admin_audit_state_after_change()}</span>
							<pre className="border-border/80 bg-background/80 text-success/90 max-h-60 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed">
								{afterSnapshot}
							</pre>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
