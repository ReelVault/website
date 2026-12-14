import type { ActionDecision, PluginCatalogEntry, PluginCatalogVersion } from "@reelvault/sdk";
import { cn } from "cn";
import { AlertTriangle, ChevronDown, Download, ExternalLink, Puzzle, RefreshCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { formatDateTime } from "@/utils/format-utils";
import { safeExternalHref } from "@/utils/safe-link";
import { pluginCatalogCategoryLabel } from "./plugin-catalog-card.utils";

interface PluginCatalogDetailProps {
	entry: PluginCatalogEntry;
	isBusy: boolean;
	/** Server decisions for installing a version and for uninstalling the installed plugin. */
	install: ActionDecision;
	uninstall: ActionDecision;
	onInstall: (entry: PluginCatalogEntry, version?: string) => void;
	onUninstall: (pluginId: string) => void;
}

interface PluginVersionRowProps {
	version: PluginCatalogVersion;
	isLatest: boolean;
	isInstalled: boolean;
	isBusy: boolean;
	install: ActionDecision;
	onInstall: (version: string) => void;
}

function PluginVersionRow({ version, isLatest, isInstalled, isBusy, install, onInstall }: PluginVersionRowProps) {
	const [expanded, setExpanded] = useState(false);

	return (
		<Collapsible open={expanded}>
			<CollapsibleTrigger type="button" variant="row" onClick={() => setExpanded((value) => !value)}>
				<span className="font-mono text-sm font-semibold">{m.common_version_badge({ version: version.version })}</span>
				{version.date && <span className="text-muted-foreground text-sm">{formatDateTime(version.date)}</span>}
				{isLatest && (
					<Badge variant="secondary" size="count">
						{m.admin_plugins_catalog_version_latest()}
					</Badge>
				)}
				{isInstalled && (
					<Badge variant="outline" size="count">
						{m.admin_plugins_catalog_version_installed()}
					</Badge>
				)}
				<ChevronDown className={cn("text-muted-foreground ml-auto size-4 shrink-0 transition-transform", !expanded && "-rotate-90")} />
			</CollapsibleTrigger>
			<CollapsibleContent>
				<div className="flex flex-col gap-3 px-4 pb-4">
					{version.changelog && <p className="text-muted-foreground text-sm wrap-break-word whitespace-pre-line">{version.changelog}</p>}
					{!isInstalled && (
						<Button
							variant="outline"
							size="sm"
							disabled={isBusy || !actionAllowed(install)}
							title={actionReason(install)}
							onClick={() => onInstall(version.version)}
							className="self-start"
						>
							<Download className="size-3.5" />
							{m.admin_plugins_catalog_version_install()}
						</Button>
					)}
					{!isInstalled && <ActionReason decision={install} />}
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
}

function CatalogHeader({ entry }: { entry: PluginCatalogEntry }) {
	return (
		<header className="flex items-start gap-4">
			<div className="bg-primary/10 text-primary flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl">
				{entry.iconUrl ? <img src={entry.iconUrl} alt="" className="size-full object-contain p-2" /> : <Puzzle className="size-6" />}
			</div>
			<div className="flex min-w-0 flex-col gap-1.5">
				<h1 className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl">{entry.name}</h1>
				<p className="text-muted-foreground text-sm">
					{entry.installedVersion ? `${m.admin_plugins_catalog_installed_label({ version: entry.installedVersion })} · ` : ""}
					{m.admin_plugins_catalog_installed_version({ version: entry.version })}
					{m.common_dot_separator()}
					{entry.repositoryName}
				</p>
			</div>
		</header>
	);
}

function CatalogIntro({ entry }: { entry: PluginCatalogEntry }) {
	const homepage = safeExternalHref(entry.homepage);

	return (
		<section className="flex flex-col gap-4">
			{entry.description && <p className="text-muted-foreground text-base leading-relaxed">{entry.description}</p>}

			<div className="flex flex-wrap items-center gap-2">
				<Badge variant="secondary">{pluginCatalogCategoryLabel(entry.category)}</Badge>
				{homepage && (
					<a
						href={homepage}
						target="_blank"
						rel="noreferrer"
						className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-9 gap-1.5 px-2 text-sm")}
					>
						<ExternalLink className="size-3.5" />
						{m.admin_plugins_catalog_homepage()}
					</a>
				)}
			</div>
		</section>
	);
}

function CatalogChangelog({ entry }: { entry: PluginCatalogEntry }) {
	if (!entry.changelog) return null;

	return (
		<Card variant="muted" padding="compact">
			<h2 className="text-sm font-semibold">{m.admin_plugins_catalog_changelog()}</h2>
			<p className="text-muted-foreground mt-2 text-sm wrap-break-word whitespace-pre-line">{entry.changelog}</p>
		</Card>
	);
}

function CatalogVersions({
	entry,
	isBusy,
	install,
	onInstall,
}: {
	entry: PluginCatalogEntry;
	isBusy: boolean;
	install: ActionDecision;
	onInstall: (entry: PluginCatalogEntry, version?: string) => void;
}) {
	if ((entry.versions?.length ?? 0) === 0) return null;

	return (
		<section className="flex flex-col gap-2">
			<h2 className="text-sm font-semibold">{m.admin_plugins_catalog_revision_history()}</h2>
			<div className="divide-border/60 bg-muted/20 divide-y overflow-hidden rounded-xl border">
				{entry.versions?.map((version) => (
					<PluginVersionRow
						key={version.version}
						version={version}
						isLatest={version.version === entry.version}
						isInstalled={version.version === entry.installedVersion}
						isBusy={isBusy}
						install={install}
						onInstall={(target) => onInstall(entry, target)}
					/>
				))}
			</div>
		</section>
	);
}

function CatalogCapabilities({ entry }: { entry: PluginCatalogEntry }) {
	return (
		<section className="flex flex-col gap-2">
			<h2 className="text-sm font-semibold">{m.admin_plugins_catalog_capabilities()}</h2>
			<div className="flex flex-wrap gap-1.5">
				{(entry.capabilities ?? []).map((capability) => (
					<Badge key={capability} variant="outline" font="mono">
						{capability}
					</Badge>
				))}
				{(entry.capabilities?.length ?? 0) === 0 && <span className="text-muted-foreground text-sm">{m.common_none()}</span>}
			</div>
		</section>
	);
}

function CatalogFooterActions({
	entry,
	isBusy,
	install,
	uninstall,
	onInstall,
	onUninstall,
}: {
	entry: PluginCatalogEntry;
	isBusy: boolean;
	install: ActionDecision;
	uninstall: ActionDecision;
	onInstall: (entry: PluginCatalogEntry) => void;
	onUninstall: (pluginId: string) => void;
}) {
	const isInstalled = entry.status === "installed";
	const hasUpdate = entry.status === "update-available";

	return (
		<div className="border-border/60 flex flex-col gap-3 border-t pt-5">
			<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
				{isInstalled ? (
					<ConfirmAction
						trigger={
							<Button variant="destructive-outline" disabled={isBusy || !actionAllowed(uninstall)} title={actionReason(uninstall)}>
								<Trash2 className="size-4" />
								{m.admin_plugins_catalog_uninstall()}
							</Button>
						}
						title={m.admin_plugins_catalog_uninstall_confirm_title({ name: entry.name })}
						description={m.admin_plugins_catalog_uninstall_confirm_description()}
						confirmLabel={m.admin_plugins_catalog_uninstall()}
						onConfirm={() => onUninstall(entry.id)}
					/>
				) : (
					<Button
						variant="default"
						disabled={isBusy || !actionAllowed(install)}
						title={actionReason(install)}
						onClick={() => onInstall(entry)}
					>
						{hasUpdate ? <RefreshCcw className="size-4" /> : <Download className="size-4" />}
						{hasUpdate ? m.admin_plugins_catalog_update() : m.admin_plugins_catalog_install()}
					</Button>
				)}
			</div>
			<div className="flex flex-wrap gap-x-3 gap-y-0.5 sm:justify-end">
				<ActionReason decision={install} />
				<ActionReason decision={uninstall} />
			</div>
		</div>
	);
}

/** The full catalog entry of one plugin: what it is, its changelog, every version and what it can do, with install or uninstall. */
export function PluginCatalogDetail({ entry, isBusy, install, uninstall, onInstall, onUninstall }: PluginCatalogDetailProps) {
	return (
		<div className="flex flex-col gap-8">
			<CatalogHeader entry={entry} />
			<CatalogIntro entry={entry} />
			<CatalogChangelog entry={entry} />
			<CatalogVersions entry={entry} isBusy={isBusy} install={install} onInstall={onInstall} />
			<CatalogCapabilities entry={entry} />

			<div className="border-warning/30 bg-warning/10 text-warning flex items-start gap-2 rounded-xl border p-4 text-sm">
				<AlertTriangle className="mt-0.5 size-4 shrink-0" />
				<span>{m.admin_plugins_catalog_trust_warning()}</span>
			</div>

			<CatalogFooterActions
				entry={entry}
				isBusy={isBusy}
				install={install}
				uninstall={uninstall}
				onInstall={onInstall}
				onUninstall={onUninstall}
			/>
		</div>
	);
}
