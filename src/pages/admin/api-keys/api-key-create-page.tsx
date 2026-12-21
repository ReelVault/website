import type { CreateApiKeyRequest } from "@reelvault/sdk";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { useAdminApiKeys } from "@/client/hooks/use-admin-api-keys";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminInfoPanel } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { CreateApiKeyForm } from "./components/api-key-form";
import { ApiKeySecretPanel } from "./components/api-key-secret-panel";

/** Full-page key creation; the resulting secret is revealed inline exactly once. */
export default function ApiKeyCreatePage() {
	const navigate = useNavigate();
	const { createMutation } = useAdminApiKeys();
	const [secret, setSecret] = useState<string | null>(null);
	usePageTitle(secret === null ? m.admin_api_keys_create_title() : m.admin_api_keys_created_title());

	const goToList = () => detach(navigate({ to: "/admin/api-keys" }));

	const create = async (input: CreateApiKeyRequest) => {
		const created = await createMutation.mutateAsync(input);
		setSecret(created.key);
	};

	return (
		<AdminEditorPage
			backTo="/admin/api-keys"
			backLabel={m.common_back()}
			title={secret === null ? m.admin_api_keys_create_title() : m.admin_api_keys_created_title()}
			aside={
				<AdminInfoPanel title={m.admin_api_keys_scope_label()} defaultOpen>
					<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_api_keys_created_warning()}</p>
				</AdminInfoPanel>
			}
		>
			{secret === null ? (
				<CreateApiKeyForm onCreate={create} onCancel={goToList} isPending={createMutation.isPending} />
			) : (
				<ApiKeySecretPanel secret={secret} title={m.admin_api_keys_created_title()} onDone={goToList} />
			)}
		</AdminEditorPage>
	);
}
