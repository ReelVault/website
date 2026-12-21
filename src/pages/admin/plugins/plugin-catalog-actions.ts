import type { ActionDecision, ErrorCode, PluginAdminStatus } from "@reelvault/sdk";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";

import { useViewer } from "@/client/hooks/use-viewer";

function decision(allowed: boolean, code?: ErrorCode): ActionDecision {
	return allowed ? { allowed: true } : { allowed: false, code: code ?? ERROR_CODES.permissionDenied };
}

/**
 * Catalog entries carry no per-entry actions; an installed plugin supplies its
 * own DTO decision, while a not-yet-installed entry falls back to the viewer's
 * `plugin.manage` permission. Both stay server-owned — no role is derived here.
 */
export function usePluginCatalogActions(plugins: PluginAdminStatus[]) {
	const { hasPermission } = useViewer();
	const canManage = hasPermission("plugin.manage");
	const fallback = () => decision(canManage, canManage ? undefined : ERROR_CODES.permissionDenied);
	const byId = new Map(plugins.map((plugin) => [plugin.id, plugin]));

	return {
		canManage,
		install: (pluginId: string): ActionDecision => byId.get(pluginId)?.actions?.install ?? fallback(),
		uninstall: (pluginId: string): ActionDecision => byId.get(pluginId)?.actions?.delete ?? fallback(),
	};
}
