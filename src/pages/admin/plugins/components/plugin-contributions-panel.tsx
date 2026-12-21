import type { PluginContributionSummary, PluginContributionsView } from "@reelvault/sdk";
import { Boxes } from "lucide-react";

import { useAdminPluginContributions } from "@/client/hooks/use-admin-plugin-contributions";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { formatNumber } from "@/utils/format-utils";

/** One contribution kind: what the manifest promises and what the runtime registered. */
interface ContributionRow {
	key: string;
	label: string;
	declared: number;
	runtime: number;
}

function contributionRows(declared: PluginContributionSummary, runtime: PluginContributionSummary): ContributionRow[] {
	return [
		{ key: "routes", label: m.admin_plugins_contributions_routes(), declared: declared.routes.length, runtime: runtime.routes.length },
		{ key: "events", label: m.admin_plugins_contributions_events(), declared: declared.events.length, runtime: runtime.events.length },
		{ key: "jobs", label: m.admin_plugins_contributions_jobs(), declared: declared.jobs.length, runtime: runtime.jobs.length },
		{
			key: "operations",
			label: m.admin_plugins_contributions_operations(),
			declared: declared.operations.length,
			runtime: runtime.operations.length,
		},
		{
			key: "providers",
			label: m.admin_plugins_contributions_providers(),
			declared: declared.providers.length,
			runtime: runtime.providers.length,
		},
		{
			key: "services",
			label: m.admin_plugins_contributions_services(),
			declared: declared.services.length,
			runtime: runtime.services.length,
		},
		{ key: "hooks", label: m.admin_plugins_contributions_hooks(), declared: declared.hooks.length, runtime: runtime.hooks.length },
		{
			key: "access-policies",
			label: m.admin_plugins_contributions_access_policies(),
			declared: declared.accessPolicies.length,
			runtime: runtime.accessPolicies.length,
		},
	];
}

function contributionTotal(summary: PluginContributionSummary): number {
	return (
		summary.routes.length +
		summary.events.length +
		summary.jobs.length +
		summary.operations.length +
		summary.providers.length +
		summary.services.length +
		summary.hooks.length +
		summary.accessPolicies.length
	);
}

function storageQuotaText(quotas: PluginContributionsView["quotas"]): string {
	const used = formatFileSize(quotas.usage.storageBytes);
	const declared = quotas.declared?.storageBytes;

	if (declared === undefined) return m.admin_plugins_contributions_quota_storage_used_unlimited({ used });

	return m.admin_plugins_contributions_quota_storage_used({ used, declared: formatFileSize(declared) });
}

function httpQuotaText(quotas: PluginContributionsView["quotas"]): string {
	const used = formatNumber(quotas.usage.httpRequests);
	const declared = quotas.declared?.httpRequestsPerMinute;

	if (declared === undefined) return m.admin_plugins_contributions_quota_http_used_unlimited({ used });

	return m.admin_plugins_contributions_quota_http_used({ used, declared: formatNumber(declared) });
}

function resourceQuotaText(quotas: PluginContributionsView["quotas"]): string | undefined {
	const declared = quotas.declared;
	const parts: string[] = [];
	if (declared?.cpuMsPerCall !== undefined) parts.push(`${formatNumber(declared.cpuMsPerCall)} ms`);
	if (declared?.memoryBytes !== undefined) parts.push(formatFileSize(declared.memoryBytes));

	return parts.length > 0 ? parts.join(" · ") : undefined;
}

/** The declared details of contributions whose summary counts do not say what the plugin will register. */
function DeclaredContributionDetails({ declared }: { declared: PluginContributionSummary }) {
	const routes = declared.routes.map((route) => `${route.method} ${route.path} · ${route.access}`);
	const providers = declared.providers.map((provider) => `${provider.id} · ${provider.kind}`);
	const operations = declared.operations.map((operation) => `${operation.id} · ${operation.phase}`);
	if (routes.length === 0 && providers.length === 0 && operations.length === 0) return null;

	return (
		<div className="flex flex-col gap-3">
			<DeclaredBadgeList title={m.admin_plugins_contributions_routes()} names={routes} />
			<DeclaredBadgeList title={m.admin_plugins_contributions_providers()} names={providers} />
			<DeclaredBadgeList title={m.admin_plugins_contributions_operations()} names={operations} />
		</div>
	);
}

function DeclaredBadgeList({ title, names }: { title: string; names: string[] }) {
	if (names.length === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<h4 className="text-sm font-medium">{title}</h4>
			<ul className="flex flex-wrap gap-1.5">
				{names.map((name) => (
					<li key={name}>
						<Badge variant="outline" font="mono">
							{name}
						</Badge>
					</li>
				))}
			</ul>
		</div>
	);
}

/** The registered names of one runtime-only contribution kind; nothing renders for an empty list. */
function RuntimeNameList({ title, names }: { title: string; names: string[] }) {
	if (names.length === 0) return null;

	return (
		<div className="flex flex-col gap-2">
			<h4 className="text-sm font-medium">{title}</h4>
			<ul className="flex flex-wrap gap-1.5">
				{names.map((name) => (
					<li key={name}>
						<Badge variant="outline" font="mono">
							{name}
						</Badge>
					</li>
				))}
			</ul>
		</div>
	);
}

/** Read-only view of what one installed plugin declared and registered, with its quota use. */
export function PluginContributionsPanel({ pluginId }: { pluginId: string }) {
	const { contributionsQuery, view } = useAdminPluginContributions(pluginId);
	const resourceQuota = view ? resourceQuotaText(view.quotas) : undefined;

	return (
		<AdminSection title={m.admin_plugins_contributions_title()}>
			<div className="flex flex-col gap-4">
				{contributionsQuery.isLoading && <AppLoadingState label={m.admin_plugins_contributions_loading()} className="min-h-24" />}

				{contributionsQuery.isError && contributionsQuery.data === undefined && (
					<AppErrorState
						title={m.admin_plugins_contributions_failed_to_load()}
						error={contributionsQuery.error}
						onRetry={() => detach(contributionsQuery.refetch)}
					/>
				)}

				{view && (
					<>
						<dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
							<div className="bg-muted/50 flex flex-col gap-0.5 rounded-lg px-3 py-2">
								<dt className="text-muted-foreground text-xs">{m.admin_plugins_contributions_quota_storage()}</dt>
								<dd className="font-medium tabular-nums">{storageQuotaText(view.quotas)}</dd>
							</div>
							<div className="bg-muted/50 flex flex-col gap-0.5 rounded-lg px-3 py-2">
								<dt className="text-muted-foreground text-xs">{m.admin_plugins_contributions_quota_http()}</dt>
								<dd className="font-medium tabular-nums">
									<span className="block">{httpQuotaText(view.quotas)}</span>
									{view.quotas.usage.httpResetSeconds !== undefined && (
										<span className="text-muted-foreground block text-xs">
											{m.admin_plugins_contributions_quota_reset({ seconds: view.quotas.usage.httpResetSeconds })}
										</span>
									)}
								</dd>
							</div>
							{resourceQuota && (
								<div className="bg-muted/50 flex flex-col gap-0.5 rounded-lg px-3 py-2">
									<dt className="text-muted-foreground text-xs">{m.admin_plugins_contributions_quota_resources()}</dt>
									<dd className="font-medium tabular-nums">{resourceQuota}</dd>
								</div>
							)}
						</dl>

						{contributionTotal(view.declared) + contributionTotal(view.runtime) === 0 ? (
							<AppEmptyState
								title={m.admin_plugins_contributions_empty_title()}
								description={m.admin_plugins_contributions_empty_description()}
								icon={Boxes}
								className="min-h-32"
							/>
						) : (
							<Table caption={m.admin_plugins_contributions_title()}>
								<TableHeader>
									<TableRow>
										<TableHead>{m.admin_plugins_contributions_column_contribution()}</TableHead>
										<TableHead>{m.admin_plugins_contributions_column_declared()}</TableHead>
										<TableHead>{m.admin_plugins_contributions_column_runtime()}</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{contributionRows(view.declared, view.runtime).map((row) => (
										<TableRow key={row.key}>
											<TableCell>{row.label}</TableCell>
											<TableCell>{row.declared}</TableCell>
											<TableCell>{row.runtime}</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						)}

						<DeclaredContributionDetails declared={view.declared} />
						<RuntimeNameList title={m.admin_plugins_contributions_registered_hooks()} names={view.runtime.hooks} />
						<RuntimeNameList title={m.admin_plugins_contributions_access_policies()} names={view.runtime.accessPolicies} />
					</>
				)}
			</div>
		</AdminSection>
	);
}
