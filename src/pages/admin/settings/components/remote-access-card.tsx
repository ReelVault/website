import type { RemoteAccessCheck } from "@reelvault/sdk/common";
import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { CheckCircle2, Copy, ExternalLink, Globe, RefreshCw, TriangleAlert, XCircle } from "lucide-react";
import { useState } from "react";

import { reelvault } from "@/client/client";
import { adminKeys } from "@/client/utils/query-keys";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { detach } from "@/lib/detach";
import { AdminTabs } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { translateByKey } from "@/utils/translate-error";

const REMOTE_ACCESS_GUIDE_URL = "https://reelvault.org/guide/remote-access";
const TAILSCALE_URL = "https://tailscale.com";

function statusLabel(ok: boolean | null): string {
	if (ok === true) return m.remote_access_status_ok();
	if (ok === false) return m.remote_access_status_fail();

	return m.remote_access_status_warn();
}

function statusTone(ok: boolean | null): "text-success" | "text-destructive" | "text-warning" {
	if (ok === true) return "text-success";
	if (ok === false) return "text-destructive";

	return "text-warning";
}

function CheckIcon({ ok }: { ok: boolean | null }) {
	if (ok === true) return <CheckCircle2 className="text-success size-4 shrink-0" aria-hidden="true" />;

	if (ok === false) return <XCircle className="text-destructive size-4 shrink-0" aria-hidden="true" />;

	return <TriangleAlert className="text-warning size-4 shrink-0" aria-hidden="true" />;
}

function CheckRow({ check }: { check: RemoteAccessCheck }) {
	const translated = translateByKey(check.code, check.params);
	const explanation = translated === check.code ? m.admin_settings_remote_check_unknown() : translated;

	return (
		<li className="flex items-start gap-2.5">
			<CheckIcon ok={check.ok} />
			<div className="min-w-0 space-y-0.5">
				<p className="text-foreground text-sm font-medium">{explanation}</p>
				<span className={cn("block text-xs font-medium", statusTone(check.ok))}>{statusLabel(check.ok)}</span>
			</div>
		</li>
	);
}

/** The server's check that names the deployment tier. It is not a row: the card shows the tier's copy instead. */
const DEPLOYMENT_TIER_CHECK_ID = "deployment-tier";

type DeploymentTier = "quick" | "home_https" | "remote";

function parseTier(value: unknown): DeploymentTier | undefined {
	if (value === "quick" || value === "home_https" || value === "remote") return value;

	return undefined;
}

function TierSummary({ tier }: { tier: DeploymentTier }) {
	const copy = tierCopy(tier);

	return (
		<div className="border-border/60 space-y-1 border-b pb-3">
			<p className="text-foreground text-sm font-medium">{copy.title}</p>
			<p className="text-muted-foreground text-xs">{copy.description}</p>
		</div>
	);
}

function tierCopy(tier: DeploymentTier): { title: string; description: string } {
	if (tier === "quick") return { title: m.remote_access_tier_quick_title(), description: m.remote_access_tier_quick_description() };
	if (tier === "home_https") {
		return { title: m.remote_access_tier_home_https_title(), description: m.remote_access_tier_home_https_description() };
	}

	return { title: m.remote_access_tier_remote_title(), description: m.remote_access_tier_remote_description() };
}

function SnippetPanel({ label, text }: { label: string; text: string }) {
	return (
		<div className="space-y-2 pt-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="text-muted-foreground text-xs">{label}</p>
				<Button
					variant="outline"
					size="sm"
					aria-label={m.admin_settings_remote_copy_snippet({ label })}
					onClick={() => detach(copyToClipboard(text, label))}
				>
					<Copy className="size-3.5" aria-hidden="true" />
					{m.common_copy()}
				</Button>
			</div>
			<pre className="border-border bg-background max-h-48 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed">
				{text}
			</pre>
		</div>
	);
}

/** Remote-access wizard: server-owned checks, a short setup guide and ready-to-paste proxy configs. */
export function RemoteAccessCard() {
	const [snippetTab, setSnippetTab] = useState<"caddy" | "nginx" | "env">("caddy");
	const diagnosticsQuery = useQuery({
		queryKey: adminKeys.remoteAccessDiagnostics(),
		queryFn: () => reelvault.admin.settings.getRemoteAccessDiagnostics(),
		staleTime: 30_000,
	});

	if (diagnosticsQuery.isPending) return <AppLoadingState label={m.admin_settings_checking_remote_config()} />;

	if (diagnosticsQuery.data === undefined) {
		return (
			<AppErrorState
				title={m.admin_settings_remote_diagnostics_failed()}
				error={diagnosticsQuery.error}
				onRetry={() => detach(diagnosticsQuery.refetch())}
			/>
		);
	}

	const { checks, generated, publicUrl, bindHost } = diagnosticsQuery.data;
	const tier = parseTier(checks.find((check) => check.id === DEPLOYMENT_TIER_CHECK_ID)?.params?.tier);
	const rows = checks.filter((check) => check.id !== DEPLOYMENT_TIER_CHECK_ID);

	if (rows.length === 0) {
		return (
			<AppEmptyState title={m.admin_settings_remote_no_checks()} description={m.admin_settings_remote_no_checks_hint()} icon={Globe} />
		);
	}

	return (
		<Card padding="compact">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="text-sm font-medium">{m.admin_settings_remote_checks_heading()}</h3>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={diagnosticsQuery.isFetching}
					aria-label={m.admin_settings_remote_refresh()}
					onClick={() => detach(diagnosticsQuery.refetch())}
				>
					<RefreshCw className={cn("size-4", { "animate-spin": diagnosticsQuery.isFetching })} aria-hidden="true" />
					{m.common_refresh()}
				</Button>
			</div>

			{tier && <TierSummary tier={tier} />}

			<ul className="space-y-2">
				{rows.map((check) => (
					<CheckRow key={check.id} check={check} />
				))}
			</ul>

			<div className="border-border/60 bg-background/60 space-y-1 rounded-lg border p-3 text-xs">
				<div className="flex justify-between gap-2">
					<span className="text-muted-foreground">{m.admin_settings_remote_public_url()}</span>
					<span className="text-foreground truncate font-mono">{publicUrl ?? m.admin_settings_remote_not_set()}</span>
				</div>
				<div className="flex justify-between gap-2">
					<span className="text-muted-foreground">{m.admin_settings_remote_bind_host()}</span>
					<span className="text-foreground truncate font-mono">{bindHost}</span>
				</div>
			</div>

			<section className="border-border/60 space-y-2 border-t pt-3">
				<h3 className="text-sm font-medium">{m.admin_settings_remote_guide()}</h3>
				<p className="text-muted-foreground text-xs">{m.admin_settings_remote_guide_order()}</p>
				<ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-xs">
					<li>{m.admin_settings_remote_guide_lan()}</li>
					<li>
						{m.admin_settings_remote_guide_tailscale()}{" "}
						<a href={TAILSCALE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
							{m.admin_settings_remote_guide_tailscale_link()}
						</a>
					</li>
					<li>{m.admin_settings_remote_guide_proxy()}</li>
				</ol>
				<p className="text-warning text-xs">{m.admin_settings_remote_guide_warning()}</p>
				<a
					href={REMOTE_ACCESS_GUIDE_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1 text-xs underline underline-offset-2"
				>
					{m.admin_settings_remote_guide_docs()}
					<ExternalLink className="size-3" aria-hidden="true" />
				</a>
			</section>

			<section className="border-border/60 space-y-2 border-t pt-3">
				<h3 className="text-sm font-medium">{m.admin_settings_remote_snippets()}</h3>
				<AdminTabs
					ariaLabel={m.admin_settings_remote_snippets()}
					value={snippetTab}
					onValueChange={setSnippetTab}
					items={[
						{ value: "caddy", label: m.admin_settings_remote_tab_caddy() },
						{ value: "nginx", label: m.admin_settings_remote_tab_nginx() },
						{ value: "env", label: m.admin_settings_remote_tab_env() },
					]}
				/>
				{snippetTab === "caddy" && <SnippetPanel label={m.admin_settings_remote_tab_caddy()} text={generated.caddy} />}
				{snippetTab === "nginx" && <SnippetPanel label={m.admin_settings_remote_tab_nginx()} text={generated.nginx} />}
				{snippetTab === "env" && <SnippetPanel label={m.admin_settings_remote_tab_env()} text={generated.env} />}
			</section>
		</Card>
	);
}
