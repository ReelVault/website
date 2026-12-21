import type { PluginSlotAction, PluginSlotName, PluginUiPlayerContext } from "@reelvault/sdk/plugin";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";

import { type ResolvedPluginSlot, resolvePluginText, usePluginSlots, usePluginUiManifest } from "@/client/hooks/use-plugin-ui";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { SidebarMenuSubButton, SidebarMenuSubItem } from "@/components/ui/sidebar";
import { detach } from "@/lib/detach";
import { isExternalHttpLink, safeInternalPath } from "@/utils/safe-link";

import { getPluginIcon } from "./icons";
import { usePluginDialogController } from "./plugin-dialog-context";
import { PluginSlotBoundary } from "./slot-error-boundary";
import { PluginSurface } from "./surface";

export type PluginSlotVariant = "buttons" | "menu-items" | "list-items" | "admin-sidebar-links" | "floating" | "sections" | "overlay";

/**
 * The render variant each slot is designed for. The mount point no longer needs
 * to repeat it — `PluginSlotHost` defaults to this map.
 */
const SLOT_VARIANTS: Record<PluginSlotName, PluginSlotVariant> = {
	"player-footer": "buttons",
	"player-controls": "buttons",
	"player-overlay": "overlay",
	"details-action-bar": "buttons",
	"root-floating-overlay": "floating",
	"navbar-profile-menu": "menu-items",
	"media-file-card-actions": "buttons",
	"details-dropdown": "menu-items",
	"admin-sidebar-plugin-section": "admin-sidebar-links",
	"dashboard-section": "sections",
};

interface PluginSlotHostProps {
	name: PluginSlotName;
	/** Override the slot's default render variant (see `SLOT_VARIANTS`). */
	variant?: PluginSlotVariant;
	/** Extra classes for the buttons and list-items variants (each slot has different sizing needs). */
	buttonClassName?: string;
	/** Row size for the menu-items variant; the profile menu matches the size of its built-in rows. */
	menuItemSize?: "default" | "lg";
	/** Live player values — passed by slots mounted inside the player. */
	playerContext?: PluginUiPlayerContext;
	/** Ambient values of the mount point (e.g. metadataId) forwarded to actions and surfaces. */
	params?: Record<string, string>;
	/** Route prefixes where this slot must not render (e.g. `["/player"]`). */
	excludePaths?: string[];
}

/**
 * Renders every enabled plugin's contribution to a named slot. The host knows
 * nothing about specific plugins — contribution shape comes entirely from the
 * aggregated ui.json manifest.
 */
export function PluginSlotHost({ name, variant, buttonClassName, menuItemSize, playerContext, params, excludePaths }: PluginSlotHostProps) {
	const resolvedVariant = variant ?? SLOT_VARIANTS[name];
	const { contributions } = usePluginSlots(name);
	const { data: manifest } = usePluginUiManifest();
	const navigate = useNavigate();
	// Boolean selector: the host re-renders only when crossing an excluded
	// prefix, not on every location publish (search-only changes included).
	const isExcluded = useLocation({
		select: (location) => excludePaths?.some((prefix) => location.pathname.startsWith(prefix)) ?? false,
	});
	const { openDialog } = usePluginDialogController();

	if (isExcluded) return null;

	if (contributions.length === 0) return null;

	const runAction = (pluginId: string, action: PluginSlotAction) => {
		switch (action.type) {
			case "page": {
				const page = manifest?.plugins[pluginId]?.pages?.find((candidate) => candidate.id === action.page);
				if (!page) return;

				detach(
					navigate({
						to: "/plugins/$pluginId/page/$pagePath",
						params: { pluginId, pagePath: page.path },
						search: { ...params, ...action.params },
					}),
				);

				return;
			}
			case "dialog":
				openDialog({ pluginId, dialog: action.dialog, params: { ...params, ...action.params }, player: playerContext });

				return;
			// Manifest-declared hrefs are untrusted input: internal navigation only
			// accepts root-relative app paths, external opening only http(s) URLs.
			// Anything else is a no-op rather than an open redirect in trusted UI.
			case "navigate": {
				const href = safeInternalPath(action.href);
				if (href !== undefined) detach(navigate({ href }));

				return;
			}
			case "external":
				if (isExternalHttpLink(action.href)) window.open(action.href.trim(), "_blank", "noopener");

				return;
			default:
				return;
		}
	};

	const entries = contributions.map((contribution, index) => ({
		key: `${contribution.pluginId}:${index}`,
		// Boundary identity: entry id (or position), plugin version and the
		// ambient params. A contribution that threw for one identity must not
		// stay blank when the entry or the plugin itself changes.
		resetKey: `${contribution.pluginId}:${contribution.id ?? index}:v=${manifest?.plugins[contribution.pluginId]?.version ?? ""}:${JSON.stringify(params ?? {})}`,
		contribution,
		label: resolvePluginText(contribution.label, contribution.defaultLocale),
		Icon: getPluginIcon(contribution.icon),
	}));

	const surface = (pluginId: string, tag: string, className?: string) => (
		<PluginSurface pluginId={pluginId} tag={tag} player={playerContext} params={params} className={className} />
	);

	/** An embedded surface is a custom element or a host-rendered schema; actions keep their button row. */
	const embeddedSurface = (contribution: ResolvedPluginSlot, className?: string) => {
		if (contribution.element) return surface(contribution.pluginId, contribution.element.tag, className);

		if (!contribution.schema) return null;

		return (
			<PluginSurface
				pluginId={contribution.pluginId}
				schema={contribution.schema}
				player={playerContext}
				params={params}
				className={className}
			/>
		);
	};

	if (resolvedVariant === "menu-items") {
		return (
			<>
				{entries.map(({ key, resetKey, contribution, label, Icon }) => (
					<PluginSlotBoundary key={key} pluginId={contribution.pluginId} resetKey={resetKey}>
						{embeddedSurface(contribution) ?? (
							<DropdownMenuItem
								size={menuItemSize}
								onClick={() => contribution.action && runAction(contribution.pluginId, contribution.action)}
							>
								<Icon className="text-muted-foreground size-4" />
								<span>{label}</span>
							</DropdownMenuItem>
						)}
					</PluginSlotBoundary>
				))}
			</>
		);
	}

	// Plain rows for menus that are not a dropdown (the mobile navigation sheet); `buttonClassName` styles each row.
	if (resolvedVariant === "list-items") {
		return (
			<>
				{entries.map(({ key, resetKey, contribution, label, Icon }) => (
					<PluginSlotBoundary key={key} pluginId={contribution.pluginId} resetKey={resetKey}>
						{embeddedSurface(contribution) ?? (
							<button
								type="button"
								className={buttonClassName}
								onClick={() => contribution.action && runAction(contribution.pluginId, contribution.action)}
							>
								<Icon aria-hidden="true" />
								<span>{label}</span>
							</button>
						)}
					</PluginSlotBoundary>
				))}
			</>
		);
	}

	if (resolvedVariant === "admin-sidebar-links") {
		return (
			<>
				{entries.map(({ key, resetKey, contribution, label, Icon }) => (
					<PluginSlotBoundary key={key} pluginId={contribution.pluginId} resetKey={resetKey}>
						<SidebarMenuSubItem>
							{embeddedSurface(contribution) ?? (
								<SidebarMenuSubButton onClick={() => contribution.action && runAction(contribution.pluginId, contribution.action)}>
									<Icon className="text-muted-foreground size-3.5 shrink-0" />
									<span className="truncate">{label}</span>
								</SidebarMenuSubButton>
							)}
						</SidebarMenuSubItem>
					</PluginSlotBoundary>
				))}
			</>
		);
	}

	// Full-width inline sections (e.g. dashboard rows) — embedded surfaces stack
	// vertically; bare actions make no sense here and are skipped.
	if (resolvedVariant === "sections") {
		return (
			<div className="flex flex-col gap-10">
				{entries.map(({ key, resetKey, contribution }) => {
					const content = embeddedSurface(contribution);
					return content ? (
						<PluginSlotBoundary key={key} pluginId={contribution.pluginId} resetKey={resetKey}>
							{content}
						</PluginSlotBoundary>
					) : null;
				})}
			</div>
		);
	}

	// An overlay container ignores pointer events so the video and chrome stay
	// clickable; only the plugin surfaces themselves accept input.
	const interactiveClassName = resolvedVariant === "overlay" ? cn(buttonClassName, "pointer-events-auto") : buttonClassName;
	// Floating buttons sit over page content: on phones they shrink to an icon, and the label stays for screen readers.
	const isFloating = resolvedVariant === "floating";

	const items = (
		<>
			{entries.map(({ key, resetKey, contribution, label, Icon }) => (
				<PluginSlotBoundary key={key} pluginId={contribution.pluginId} resetKey={resetKey}>
					{embeddedSurface(contribution, interactiveClassName) ?? (
						<Button
							variant="outline"
							size={contribution.iconOnly ? "icon" : "default"}
							className={cn(interactiveClassName, isFloating && "max-sm:size-11 max-sm:px-0")}
							aria-label={label}
							onClick={() => contribution.action && runAction(contribution.pluginId, contribution.action)}
						>
							<Icon className="size-5" aria-hidden="true" />
							{contribution.iconOnly ? null : <span className={isFloating ? "max-sm:sr-only" : undefined}>{label}</span>}
						</Button>
					)}
				</PluginSlotBoundary>
			))}
		</>
	);

	if (resolvedVariant === "overlay") {
		return <div className="pointer-events-none absolute inset-0 z-(--z-floating)">{items}</div>;
	}

	if (resolvedVariant === "floating") {
		return <div className="fixed right-4 bottom-24 z-(--z-floating) flex flex-col items-end gap-2 sm:right-6 xl:bottom-6">{items}</div>;
	}

	return items;
}
