import type { ApiKey } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { useAdminApiKeys } from "@/client/hooks/use-admin-api-keys";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatDate } from "@/utils/format-utils";

import { ApiKeySecretPanel } from "./components/api-key-secret-panel";

const SKELETON_KEYS = ["1", "2", "3"] as const;
/** A key expiring inside this window is listed by the "expiring soon" filter. */
const EXPIRING_WINDOW_MS = 14 * 86_400_000;

export default function AdminApiKeysPage() {
	const query = useAdminApiKeys();
	const [rotatedSecret, setRotatedSecret] = useState<string | null>(null);
	const [expiringOnly, setExpiringOnly] = useState(false);
	const apiKeys = query.apiKeysQuery.data ?? [];
	const expiringCount = apiKeys.filter((key) => isExpiringSoon(key)).length;
	const visibleKeys = expiringOnly ? apiKeys.filter((key) => isExpiringSoon(key)) : apiKeys;

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_api_keys_heading()}
				actions={
					<Button size="sm" nativeButton={false} render={<Link to="/admin/api-keys/new" />}>
						{m.admin_api_keys_create()}
					</Button>
				}
			/>

			{rotatedSecret && (
				<ApiKeySecretPanel secret={rotatedSecret} title={m.admin_api_keys_rotated_title()} onDone={() => setRotatedSecret(null)} />
			)}

			{query.apiKeysQuery.isError && query.apiKeysQuery.data === undefined ? (
				<AdminSection>
					<AppErrorState title={m.admin_api_keys_heading()} onRetry={() => detach(() => query.apiKeysQuery.refetch())} />
				</AdminSection>
			) : (
				<AdminSection>
					{query.apiKeysQuery.isPending ? (
						<div className="flex flex-col gap-3">
							{SKELETON_KEYS.map((key) => (
								<Skeleton key={key} className="h-16 w-full" />
							))}
						</div>
					) : null}
					{!query.apiKeysQuery.isPending && apiKeys.length === 0 ? (
						<AppEmptyState title={m.admin_api_keys_empty()} description={m.admin_api_keys_empty_description()} />
					) : null}
					{!query.apiKeysQuery.isPending && apiKeys.length > 0 ? (
						<div className="flex flex-col gap-3">
							<div>
								<Button variant="outline" size="sm" aria-pressed={expiringOnly} onClick={() => setExpiringOnly((value) => !value)}>
									{m.admin_api_keys_expiring_filter()}
									<Badge variant="secondary" font="mono">
										{expiringCount}
									</Badge>
								</Button>
							</div>
							{visibleKeys.map((apiKey) => (
								<Card key={apiKey.id} variant="subtle" padding="compact" className="flex flex-wrap items-center justify-between gap-3">
									<div className="flex min-w-0 flex-col gap-1">
										<div className="flex items-center gap-2">
											<span className="text-sm font-semibold">{apiKey.name}</span>
											<Badge variant={apiKey.scope === "full" ? "destructive" : "secondary"} font="mono">
												{apiKey.scope === "full" ? m.admin_api_keys_scope_full() : m.admin_api_keys_scope_read_only()}
											</Badge>
											{apiKey.expiresAt && isExpired(apiKey.expiresAt) && <Badge variant="destructive">{m.admin_api_keys_expired()}</Badge>}
										</div>
										<div className="text-muted-foreground flex flex-wrap gap-x-4 text-xs">
											<span className="font-mono">{`${apiKey.keyPrefix}…`}</span>
											<span>{m.admin_api_keys_created_value({ date: formatDate(apiKey.createdAt) })}</span>
											{apiKey.createdByName && <span>{m.admin_api_keys_created_by({ name: apiKey.createdByName })}</span>}
											{apiKey.expiresAt && <span>{m.admin_api_keys_expires_value({ date: formatDate(apiKey.expiresAt) })}</span>}
											{apiKey.lastUsedAt && <span>{m.admin_api_keys_last_used_value({ date: formatDate(apiKey.lastUsedAt) })}</span>}
										</div>
									</div>
									<div className="flex flex-wrap items-center gap-2">
										<Button
											variant="outline"
											size="sm"
											aria-label={m.admin_api_keys_edit_named({ name: apiKey.name })}
											disabled={query.updateMutation.isPending}
											nativeButton={false}
											render={<Link to="/admin/api-keys/$id" params={{ id: apiKey.id }} preloadDelay={250} />}
										>
											{m.admin_api_keys_edit()}
										</Button>
										<ConfirmAction
											trigger={
												<Button
													variant="outline"
													size="sm"
													aria-label={m.admin_api_keys_rotate_named({ name: apiKey.name })}
													disabled={query.rotateMutation.isPending}
												>
													{m.admin_api_keys_rotate()}
												</Button>
											}
											title={m.admin_api_keys_rotate_title({ name: apiKey.name })}
											description={m.admin_api_keys_rotate_description()}
											confirmLabel={m.admin_api_keys_rotate()}
											onConfirm={async () => {
												if (query.rotateMutation.isPending) return;

												const rotated = await query.rotateMutation.mutateAsync(apiKey.id);
												setRotatedSecret(rotated.key);
											}}
										/>
										<ConfirmAction
											trigger={
												<Button
													variant="outline"
													size="sm"
													aria-label={m.admin_api_keys_revoke_named({ name: apiKey.name })}
													disabled={query.revokeMutation.isPending}
												>
													{m.admin_api_keys_revoke()}
												</Button>
											}
											title={m.admin_api_keys_revoke_title({ name: apiKey.name })}
											description={m.admin_api_keys_revoke_description()}
											confirmLabel={m.admin_api_keys_revoke()}
											onConfirm={async () => {
												if (query.revokeMutation.isPending) return;

												await query.revokeMutation.mutateAsync(apiKey.id);
											}}
										/>
									</div>
								</Card>
							))}
						</div>
					) : null}
				</AdminSection>
			)}
		</div>
	);
}

function isExpired(expiresAt: string): boolean {
	return new Date(expiresAt).getTime() < Date.now();
}

function isExpiringSoon(apiKey: ApiKey): boolean {
	if (!apiKey.expiresAt) return false;

	const remainingMs = new Date(apiKey.expiresAt).getTime() - Date.now();

	return remainingMs > 0 && remainingMs <= EXPIRING_WINDOW_MS;
}
