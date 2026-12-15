import type { PluginGrantView } from "@reelvault/sdk/client";
import { ERROR_CODES } from "@reelvault/sdk/common";
import { ExternalLink, Info, ShieldAlert } from "lucide-react";
import { useAdminPluginGrant } from "@/client/hooks/use-admin-plugin-grant";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { detach } from "@/lib/detach";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { formatDate } from "@/utils/format-utils";
import { capabilityDescription } from "./plugin-capability-description";

const CAPABILITY_REFERENCE = "https://reelvault.org/reference/plugin/generated/capabilities";

function statusLabel(status: PluginGrantView["status"]): string {
	switch (status) {
		case "granted":
			return m.admin_plugins_grant_status_granted();
		case "legacy":
			return m.admin_plugins_grant_status_legacy();
		case "consent_required":
			return m.admin_plugins_grant_status_consent_required();
		case "outdated":
			return m.admin_plugins_grant_status_outdated();
		case "revoked":
			return m.admin_plugins_grant_status_revoked();
		default:
			return m.admin_plugins_grant_status_unknown();
	}
}

function hashLabel(grant: PluginGrantView): string {
	if (grant.grant === null) return m.admin_plugins_grant_hash_none();

	return grant.grant.permissionsHash === grant.currentHash ? m.admin_plugins_grant_hash_match() : m.admin_plugins_grant_hash_mismatch();
}

/** Server-owned consent state for one installed plugin. The UI never decides what a capability permits. */
export function PluginGrantPanel({ pluginId, errorCode }: { pluginId: string; errorCode?: string | undefined }) {
	const { grantQuery, grant, approve, revoke, isApproving, isRevoking } = useAdminPluginGrant(pluginId);

	return (
		<Card>
			<CardHeader>
				<CardTitle>{m.admin_plugins_grant_title()}</CardTitle>
				<CardDescription>{m.admin_plugins_grant_description()}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				<Alert>
					<ShieldAlert aria-hidden="true" className="size-4" />
					<AlertTitle>{m.admin_plugins_grant_warning_title()}</AlertTitle>
					<AlertDescription>{m.admin_plugins_grant_warning()}</AlertDescription>
				</Alert>

				{errorCode === ERROR_CODES.pluginConsentRequired && (
					<Alert>
						<Info aria-hidden="true" className="size-4" />
						<AlertTitle>{m.admin_plugins_grant_consent_required_title()}</AlertTitle>
						<AlertDescription>{m.admin_plugins_grant_consent_required()}</AlertDescription>
					</Alert>
				)}

				{grantQuery.isLoading && <AppLoadingState label={m.admin_plugins_grant_loading()} className="min-h-24" />}

				{grantQuery.isError && grantQuery.data === undefined && (
					<AppErrorState
						title={m.admin_plugins_grant_failed_to_load()}
						error={grantQuery.error}
						onRetry={() => detach(grantQuery.refetch)}
					/>
				)}

				{grant && (
					<>
						<dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
							<div className="bg-muted/50 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
								<dt className="text-muted-foreground text-xs">{m.admin_plugins_grant_status()}</dt>
								<dd className="font-medium">{statusLabel(grant.status)}</dd>
							</div>
							<div className="bg-muted/50 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
								<dt className="text-muted-foreground text-xs">{m.admin_plugins_grant_hash()}</dt>
								<dd className="font-medium">{hashLabel(grant)}</dd>
							</div>
						</dl>

						{grant.grant && (
							<div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
								<span>
									{m.admin_plugins_grant_approved_by({ actor: grant.grant.approvedBy, date: formatDate(grant.grant.approvedAt) })}
								</span>
								{grant.grant.revokedAt && <span>{m.admin_plugins_grant_revoked_at({ date: formatDate(grant.grant.revokedAt) })}</span>}
								{grant.grant.legacy && <span>{m.admin_plugins_grant_legacy_badge()}</span>}
							</div>
						)}

						<div className="flex flex-col gap-2">
							<h4 className="text-sm font-medium">{m.admin_plugins_grant_capabilities()}</h4>
							{grant.capabilities.length === 0 ? (
								<p className="text-muted-foreground text-xs">{m.admin_plugins_grant_no_capabilities()}</p>
							) : (
								<ul className="flex flex-col gap-2">
									{grant.capabilities.map((capability) => (
										<li key={capability} className="flex flex-wrap items-center gap-2 text-xs">
											<Badge variant="outline" font="mono">
												{capability}
											</Badge>
											<span className="text-muted-foreground">{capabilityDescription(capability)}</span>
										</li>
									))}
								</ul>
							)}
							<a
								href={CAPABILITY_REFERENCE}
								target="_blank"
								rel="noreferrer"
								className="text-primary inline-flex w-fit items-center gap-1 text-xs underline underline-offset-4"
							>
								{m.admin_plugins_grant_reference_link()}
								<ExternalLink aria-hidden="true" className="size-3" />
							</a>
						</div>

						{grant.permissions.length > 0 && (
							<div className="flex flex-col gap-2">
								<h4 className="text-sm font-medium">{m.admin_plugins_grant_reasons()}</h4>
								<ul className="flex flex-col gap-2">
									{grant.permissions.map((permission) => (
										<li key={`${permission.name}:${permission.reason}`} className="text-muted-foreground text-xs wrap-break-word">
											{m.admin_plugins_grant_reason_item({ name: permission.name, reason: permission.reason })}
										</li>
									))}
								</ul>
							</div>
						)}

						<div className="border-border/60 flex flex-col gap-2 border-t pt-4">
							<div className="flex flex-wrap items-center gap-2">
								{actionAllowed(grant.actions.approve) ? (
									<ConfirmAction
										trigger={
											<Button type="button" size="sm" disabled={isApproving}>
												{m.admin_plugins_grant_approve()}
											</Button>
										}
										title={m.admin_plugins_grant_approve_confirm_title()}
										description={m.admin_plugins_grant_approve_confirm_description()}
										confirmLabel={m.admin_plugins_grant_approve()}
										onConfirm={() => approve({})}
									/>
								) : (
									<Button type="button" size="sm" disabled title={actionReason(grant.actions.approve)}>
										{m.admin_plugins_grant_approve()}
									</Button>
								)}

								{actionAllowed(grant.actions.revoke) ? (
									<ConfirmAction
										trigger={
											<Button type="button" variant="destructive-outline" size="sm" disabled={isRevoking}>
												{m.admin_plugins_grant_revoke()}
											</Button>
										}
										title={m.admin_plugins_grant_revoke_confirm_title()}
										description={m.admin_plugins_grant_revoke_confirm_description()}
										confirmLabel={m.admin_plugins_grant_revoke()}
										onConfirm={() => revoke()}
									/>
								) : (
									<Button type="button" variant="destructive-outline" size="sm" disabled title={actionReason(grant.actions.revoke)}>
										{m.admin_plugins_grant_revoke()}
									</Button>
								)}
							</div>
							<div className="flex flex-wrap gap-x-3 gap-y-0.5">
								<ActionReason decision={grant.actions.approve} />
								<ActionReason decision={grant.actions.revoke} />
							</div>
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
