import type { UpdateApiKeyRequest } from "@reelvault/sdk";
import { useNavigate, useParams } from "@tanstack/react-router";

import { useAdminApiKeys } from "@/client/hooks/use-admin-api-keys";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminDangerZone, AdminEditorLoadingFrame, AdminEditorPage, AdminInfoPanel } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatDate } from "@/utils/format-utils";

import { EditApiKeyForm } from "./components/api-key-form";

/** Full-page key editor; revocation is the only dialog left in this flow. */
export default function ApiKeyEditPage() {
	const { id } = useParams({ from: "/admin/api-keys/$id" });
	const navigate = useNavigate();
	const { apiKeysQuery, updateMutation, revokeMutation } = useAdminApiKeys();
	const apiKey = apiKeysQuery.data?.find((key) => key.id === id);
	usePageTitle(apiKey?.name ?? m.admin_api_keys_edit_title());

	const goToList = () => detach(navigate({ to: "/admin/api-keys" }));

	if (apiKeysQuery.isPending) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/api-keys"
				backLabel={m.common_back()}
				title={m.admin_api_keys_edit_title()}
				label={m.admin_api_keys_edit_title()}
			/>
		);
	}

	if (apiKeysQuery.isError && apiKeysQuery.data === undefined) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/api-keys" label={m.common_back()} />
				<AppErrorState
					title={m.admin_api_keys_failed_to_fetch()}
					error={apiKeysQuery.error}
					onRetry={() => detach(apiKeysQuery.refetch())}
				/>
			</div>
		);
	}

	if (!apiKey) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/api-keys" label={m.common_back()} />
				<AppEmptyState title={m.admin_api_keys_edit_title()} description={m.admin_api_keys_empty_description()} />
			</div>
		);
	}

	const save = async (body: UpdateApiKeyRequest) => {
		await updateMutation.mutateAsync({ id, body });
		goToList();
	};

	const revoke = async () => {
		await revokeMutation.mutateAsync(id);
		goToList();
	};

	return (
		<AdminEditorPage
			backTo="/admin/api-keys"
			backLabel={m.common_back()}
			title={m.admin_api_keys_edit_title()}
			aside={
				<AdminInfoPanel title={apiKey.name} description={`${apiKey.keyPrefix}…`} defaultOpen>
					<dl className="text-muted-foreground flex flex-col gap-2 text-xs">
						<div className="flex items-center justify-between gap-2">
							<dt>{m.admin_api_keys_scope_label()}</dt>
							<dd>
								<Badge variant={apiKey.scope === "full" ? "destructive" : "secondary"} font="mono">
									{apiKey.scope === "full" ? m.admin_api_keys_scope_full() : m.admin_api_keys_scope_read_only()}
								</Badge>
							</dd>
						</div>
						<div className="flex items-center justify-between gap-2">
							<dt>{m.admin_api_keys_created_value({ date: formatDate(apiKey.createdAt) })}</dt>
						</div>
						{apiKey.createdByName && (
							<div className="flex items-center justify-between gap-2">
								<dt>{m.admin_api_keys_created_by({ name: apiKey.createdByName })}</dt>
							</div>
						)}
						{apiKey.expiresAt && (
							<div className="flex items-center justify-between gap-2">
								<dt>{m.admin_api_keys_expires_value({ date: formatDate(apiKey.expiresAt) })}</dt>
							</div>
						)}
						{apiKey.lastUsedAt && (
							<div className="flex items-center justify-between gap-2">
								<dt>{m.admin_api_keys_last_used_value({ date: formatDate(apiKey.lastUsedAt) })}</dt>
							</div>
						)}
					</dl>
				</AdminInfoPanel>
			}
		>
			<EditApiKeyForm key={apiKey.id} apiKey={apiKey} onSave={save} onCancel={goToList} isPending={updateMutation.isPending} />

			<AdminDangerZone title={m.admin_api_keys_revoke()} description={m.admin_api_keys_revoke_description()}>
				<ConfirmAction
					trigger={
						<Button type="button" variant="destructive" disabled={revokeMutation.isPending}>
							{m.admin_api_keys_revoke()}
						</Button>
					}
					title={m.admin_api_keys_revoke_title({ name: apiKey.name })}
					description={m.admin_api_keys_revoke_description()}
					confirmLabel={m.admin_api_keys_revoke()}
					onConfirm={() => detach(revoke())}
				/>
			</AdminDangerZone>
		</AdminEditorPage>
	);
}
