import type { ActionDecision, PluginAdminStatus } from "@reelvault/sdk";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";
import { Link } from "@tanstack/react-router";
import {
	AlertTriangle,
	Info,
	MoreVertical,
	PauseCircle,
	PlayCircle,
	Puzzle,
	RefreshCw,
	ShieldCheck,
	Sliders,
	Trash2,
	XCircle,
} from "lucide-react";
import { ConfirmAction } from "@/components/confirm-action";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { formatDate } from "@/utils/format-utils";
import { translateCode } from "@/utils/translate-error";
import { capabilityDescription } from "./plugin-capability-description";

/** The translated text for the failure's code; the generic load failure when the website has no message for it. */
function pluginErrorText(plugin: PluginAdminStatus): string | undefined {
	return plugin.errorCode ? translateCode(plugin.errorCode, m.plugin_load_failed()) : undefined;
}

function cardStatusVariant(isFailed: boolean, isEnabled: boolean): "error" | "success" | "idle" {
	if (isFailed) return "error";

	if (isEnabled) return "success";

	return "idle";
}

function PluginBadges({ plugin }: { plugin: PluginAdminStatus }) {
	return (
		<div className="flex flex-wrap items-center gap-1.5">
			<Badge variant="outline" font="mono">
				{m.common_version_badge({ version: plugin.version })}
			</Badge>
			{plugin.updateAvailable && <Badge>{m.admin_plugins_update_available()}</Badge>}
			{plugin.integrityOk === false && (
				<Badge variant="destructive">
					<AlertTriangle className="size-3" />
					{m.admin_plugins_integrity_mismatch()}
				</Badge>
			)}
		</div>
	);
}

function PluginDetails({ plugin }: { plugin: PluginAdminStatus }) {
	return (
		<>
			{plugin.description && <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed">{plugin.description}</p>}

			<dl className="grid grid-cols-3 gap-2 text-sm">
				<div className="bg-muted/50 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
					<dt className="text-muted-foreground truncate text-xs">{m.common_providers_label()}</dt>
					<dd className="font-semibold tabular-nums">{plugin.providers}</dd>
				</div>
				<div className="bg-muted/50 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
					<dt className="text-muted-foreground truncate text-xs">{m.common_subtitles()}</dt>
					<dd className="font-semibold tabular-nums">{plugin.subtitleProviders}</dd>
				</div>
				<div className="bg-muted/50 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
					<dt className="text-muted-foreground truncate text-xs">{m.admin_plugins_jobs_label()}</dt>
					<dd className="font-semibold tabular-nums">{plugin.jobs}</dd>
				</div>
			</dl>

			{plugin.capabilities.length > 0 && (
				<div className="flex flex-col gap-1.5">
					<span className="text-muted-foreground text-xs">{m.admin_plugins_capabilities_label()}</span>
					<div className="flex flex-wrap gap-1.5">
						{plugin.capabilities.map((capability) => (
							<Badge key={capability} variant="outline" font="mono" title={capabilityDescription(capability)}>
								{capability}
							</Badge>
						))}
					</div>
				</div>
			)}

			{plugin.installedAt && plugin.source && (
				<p className="text-muted-foreground text-xs wrap-break-word">
					{m.admin_plugins_installed_on({ date: formatDate(plugin.installedAt), source: plugin.source })}
				</p>
			)}

			{plugin.configReadError && (
				<div className="border-warning/30 bg-warning/10 text-warning flex items-start gap-1.5 rounded-lg border p-3 text-xs">
					<AlertTriangle className="mt-px size-3.5 shrink-0" />
					<span>{m.admin_plugins_config_unreadable()}</span>
				</div>
			)}

			{plugin.errorCode && (
				<div className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border p-3 text-xs">
					<div className="flex items-center gap-1.5 font-bold">
						<XCircle className="size-3.5 shrink-0" />
						<span>{m.admin_plugins_loading_error({ failurePhase: plugin.failurePhase ?? "runtime" })}</span>
					</div>
					<p className="mt-1 font-mono text-xs wrap-break-word">{pluginErrorText(plugin)}</p>
				</div>
			)}

			{plugin.errorCode === ERROR_CODES.pluginConsentRequired && (
				<p className="text-warning border-warning/30 bg-warning/10 rounded-lg border p-3 text-xs">
					{m.admin_plugins_grant_consent_required_card({ name: plugin.name })}
				</p>
			)}
		</>
	);
}

function PluginPrimaryActions({
	plugin,
	edit,
	manage,
	isBusy,
	isEnabled,
	onEnable,
	onDisable,
}: {
	plugin: PluginAdminStatus;
	edit: ActionDecision | undefined;
	manage: ActionDecision | undefined;
	isBusy: boolean;
	isEnabled: boolean;
	onEnable: (id: string) => void;
	onDisable: (id: string) => void;
}) {
	return (
		<>
			{actionAllowed(edit) ? (
				<Button
					variant="outline"
					size="sm"
					nativeButton={false}
					render={<Link to="/admin/plugins/$id" params={{ id: plugin.id }} preloadDelay={250} />}
					title={m.admin_plugins_configure_hint()}
				>
					<Sliders className="size-3.5" />
					{m.player_settings_word()}
				</Button>
			) : (
				<Button variant="outline" size="sm" disabled title={actionReason(edit)}>
					<Sliders className="size-3.5" />
					{m.player_settings_word()}
				</Button>
			)}

			{isEnabled ? (
				<ConfirmAction
					trigger={
						<Button variant="destructive-outline" size="sm" disabled={isBusy || !actionAllowed(manage)} title={actionReason(manage)}>
							<PauseCircle className="size-3.5" />
							{m.admin_plugins_disable()}
						</Button>
					}
					title={m.admin_plugins_disable_confirm({ name: plugin.name })}
					description={m.admin_plugins_disable_notice()}
					confirmLabel={m.admin_plugins_disable()}
					onConfirm={() => onDisable(plugin.id)}
				/>
			) : (
				<Button
					variant="default"
					size="sm"
					disabled={isBusy || !actionAllowed(manage)}
					title={actionReason(manage)}
					onClick={() => onEnable(plugin.id)}
				>
					<PlayCircle className="size-3.5" />
					{m.admin_plugins_enable()}
				</Button>
			)}
		</>
	);
}

function PluginSelectionAndUninstall({
	plugin,
	remove,
	isBusy,
	selected,
	onToggleSelect,
	onUninstall,
}: {
	plugin: PluginAdminStatus;
	remove: ActionDecision | undefined;
	isBusy: boolean;
	selected: boolean;
	onToggleSelect?: (() => void) | undefined;
	onUninstall?: (() => void) | undefined;
}) {
	return (
		<div className="ml-auto flex items-center gap-2">
			{onToggleSelect && (
				<label className="flex cursor-pointer items-center gap-1.5 text-xs">
					<input
						type="checkbox"
						checked={selected}
						onChange={onToggleSelect}
						className="accent-primary size-4"
						aria-label={m.admin_plugins_select_named({ name: plugin.name })}
					/>
					{m.admin_plugins_select()}
				</label>
			)}

			{onUninstall && (
				<ConfirmAction
					trigger={
						<Button
							variant="destructive-ghost"
							size="icon-sm"
							disabled={isBusy || !actionAllowed(remove)}
							aria-label={m.admin_plugins_catalog_uninstall()}
							title={actionReason(remove) ?? m.admin_plugins_catalog_uninstall()}
						>
							<Trash2 className="size-3.5" />
						</Button>
					}
					title={m.admin_plugins_catalog_uninstall_confirm_title({ name: plugin.name })}
					description={m.admin_plugins_catalog_uninstall_confirm_description()}
					confirmLabel={m.admin_plugins_catalog_uninstall()}
					onConfirm={onUninstall}
				/>
			)}
		</div>
	);
}

function PluginMoreMenu({
	plugin,
	manage,
	isBusy,
	onSetPinned,
	onSetCsp,
	onOpenDetails,
	onReload,
}: {
	plugin: PluginAdminStatus;
	manage: ActionDecision | undefined;
	isBusy: boolean;
	onSetPinned?: ((id: string, pinned: boolean) => void) | undefined;
	onSetCsp?: ((id: string, enabled: boolean) => void) | undefined;
	onOpenDetails?: (() => void) | undefined;
	onReload: (id: string) => void;
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button variant="outline" size="icon-sm" disabled={isBusy} aria-label={m.common_actions()} />}>
				<MoreVertical className="size-4" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-56">
				{onSetPinned && plugin.pinned !== undefined && (
					<DropdownMenuItem
						disabled={isBusy || !actionAllowed(manage)}
						title={actionReason(manage) ?? m.admin_plugins_pin_hint()}
						onClick={() => onSetPinned(plugin.id, plugin.pinned !== true)}
					>
						{plugin.pinned ? m.admin_plugins_unpin() : m.admin_plugins_pin()}
					</DropdownMenuItem>
				)}

				{onSetCsp && plugin.cspDisabled !== undefined && (
					<DropdownMenuItem
						disabled={isBusy || !actionAllowed(manage)}
						title={actionReason(manage) ?? m.admin_plugins_csp_hint()}
						onClick={() => onSetCsp(plugin.id, plugin.cspDisabled === true)}
					>
						<ShieldCheck className="size-4" />
						{plugin.cspDisabled ? m.admin_plugins_csp_allow() : m.admin_plugins_csp_refuse()}
					</DropdownMenuItem>
				)}

				{onOpenDetails && (
					<DropdownMenuItem disabled={isBusy} onClick={onOpenDetails}>
						<Info className="size-4" />
						{m.admin_plugins_catalog_details()}
					</DropdownMenuItem>
				)}

				<DropdownMenuItem disabled={isBusy} onClick={() => onReload(plugin.id)}>
					<RefreshCw className="size-4" />
					{m.admin_plugins_reload()}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

interface PluginCardProps {
	plugin: PluginAdminStatus;
	isBusy: boolean;
	/** Present when the plugin exists in a catalog repository — opens the details dialog with its version history. */
	onOpenDetails?: () => void;
	/** Present for installed plugins without a catalog entry (side-loaded archives). */
	onUninstall?: (() => void) | undefined;
	onEnable: (id: string) => void;
	onDisable: (id: string) => void;
	onReload: (id: string) => void;
	/** Present for installed plugins: allows or refuses the CSP sources the manifest declares. */
	onSetCsp?: ((id: string, enabled: boolean) => void) | undefined;
	/** Present for installed plugins: keeps the installed version, so the catalog offers no update. */
	onSetPinned?: ((id: string, pinned: boolean) => void) | undefined;
	/** Present when the card can be selected for a bulk action. */
	selected?: boolean;
	onToggleSelect?: (() => void) | undefined;
}

export function PluginCard({
	plugin,
	isBusy,
	onOpenDetails,
	onUninstall,
	onEnable,
	onDisable,
	onReload,
	onSetCsp,
	onSetPinned,
	selected = false,
	onToggleSelect,
}: PluginCardProps) {
	const install = plugin.actions?.install;
	const edit = plugin.actions?.edit;
	const manage = plugin.actions?.manage;
	const remove = plugin.actions?.delete;
	const isEnabled = plugin.state === "enabled";
	const isFailed = plugin.state === "failed" || Boolean(plugin.errorCode);
	const statusVariant = cardStatusVariant(isFailed, isEnabled);

	return (
		<Card variant="subtle" padding="compact" className="flex flex-col gap-4">
			<div className="flex items-start gap-3">
				<div className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-xl">
					<Puzzle className="size-6" />
				</div>
				<div className="min-w-0 flex-1">
					<h3 className="text-foreground truncate text-lg leading-tight font-semibold">{plugin.name}</h3>
					<p className="text-muted-foreground truncate font-mono text-xs">{m.common_id_label({ id: plugin.id })}</p>
				</div>
				<StatusBadge status={statusVariant} label={plugin.state} />
			</div>

			<PluginBadges plugin={plugin} />

			<PluginDetails plugin={plugin} />

			{/* Actions: configuration and the state change stay in view, the rest sits in the menu */}
			<div className="border-border/60 mt-auto flex flex-col gap-1 border-t pt-4">
				<div className="flex flex-wrap items-center gap-2">
					<PluginPrimaryActions
						plugin={plugin}
						edit={edit}
						manage={manage}
						isBusy={isBusy}
						isEnabled={isEnabled}
						onEnable={onEnable}
						onDisable={onDisable}
					/>

					<PluginSelectionAndUninstall
						plugin={plugin}
						remove={remove}
						isBusy={isBusy}
						selected={selected}
						onToggleSelect={onToggleSelect}
						onUninstall={onUninstall}
					/>

					<PluginMoreMenu
						plugin={plugin}
						manage={manage}
						isBusy={isBusy}
						onSetPinned={onSetPinned}
						onSetCsp={onSetCsp}
						onOpenDetails={onOpenDetails}
						onReload={onReload}
					/>
				</div>
				<div className="flex flex-wrap gap-x-3 gap-y-0.5">
					<ActionReason decision={install} />
					<ActionReason decision={edit} />
					<ActionReason decision={manage} />
					<ActionReason decision={remove} />
				</div>
			</div>
		</Card>
	);
}
