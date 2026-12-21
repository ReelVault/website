import { KeyRound, LockOpen, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { usePluginCatalog } from "@/client/hooks/use-plugin-catalog";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminFormSection, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatDateTime } from "@/utils/format-utils";
import { translateCode } from "@/utils/translate-error";

import { PluginRepositoryForm } from "./components/plugin-repository-form";

type Repository = ReturnType<typeof usePluginCatalog>["repositories"][number];

/** Full-page repository management: add/edit fields and enable/refresh/remove actions stay on the page. */
export default function PluginRepositoriesPage() {
	const {
		repositories,
		repositoriesQuery,
		createRepository,
		updateRepository,
		deleteRepository,
		refreshRepository,
		isCreatingRepository,
		isUpdatingRepository,
		isDeletingRepository,
		isRefreshingRepository,
	} = usePluginCatalog();
	const [editingId, setEditingId] = useState<string | null>(null);
	const editingRepository = repositories.find((repository) => repository.id === editingId);

	usePageTitle(m.admin_plugins_repositories_title());

	const isBusy = isCreatingRepository || isUpdatingRepository || isDeletingRepository || isRefreshingRepository;

	let repositoriesContent: ReactNode;
	if (repositoriesQuery.isPending) {
		repositoriesContent = <AppLoadingState label={m.admin_plugins_loading()} />;
	} else if (repositoriesQuery.isError && repositoriesQuery.data === undefined) {
		repositoriesContent = (
			<AppErrorState
				title={m.admin_plugins_repositories_failed_to_fetch()}
				error={repositoriesQuery.error}
				onRetry={() => detach(repositoriesQuery.refetch())}
			/>
		);
	} else if (repositories.length === 0) {
		repositoriesContent = <AppEmptyState title={m.admin_plugins_repositories_empty()} />;
	} else {
		repositoriesContent = (
			<div className="flex flex-col gap-3">
				{repositories.map((repository) => (
					<RepositoryRow
						key={repository.id}
						repository={repository}
						isBusy={isBusy}
						isEditing={repository.id === editingId}
						onEdit={() => setEditingId(repository.id === editingId ? null : repository.id)}
						onUpdate={(body) => {
							detach(updateRepository(repository.id, body));
						}}
						onRefresh={() => detach(refreshRepository(repository.id))}
						onDelete={() => {
							if (editingId === repository.id) setEditingId(null);
							detach(deleteRepository(repository.id));
						}}
					/>
				))}
			</div>
		);
	}

	return (
		<AdminEditorPage backTo="/admin/plugins" backLabel={m.common_back()} title={m.admin_plugins_repositories_title()}>
			<AdminSection title={m.admin_plugins_repositories_title()}>{repositoriesContent}</AdminSection>

			{editingRepository && (
				<AdminFormSection
					title={m.admin_plugins_repositories_edit_title()}
					description={m.admin_plugins_repositories_edit_description()}
					icon={Pencil}
				>
					<PluginRepositoryForm
						key={editingRepository.id}
						initial={{ name: editingRepository.name, url: editingRepository.url }}
						isBusy={isBusy}
						onCancel={() => setEditingId(null)}
						onSubmit={async (values) => {
							await updateRepository(editingRepository.id, values);
							setEditingId(null);
						}}
					/>
				</AdminFormSection>
			)}

			<AdminFormSection title={m.admin_plugins_repositories_add_title()} icon={Plus}>
				<PluginRepositoryForm
					isBusy={isBusy}
					onSubmit={async (values) => {
						await createRepository(values);
					}}
				/>
			</AdminFormSection>
		</AdminEditorPage>
	);
}

function RepositoryRow({
	repository,
	isBusy,
	isEditing,
	onEdit,
	onUpdate,
	onRefresh,
	onDelete,
}: {
	repository: Repository;
	isBusy: boolean;
	isEditing: boolean;
	onEdit: () => void;
	onUpdate: (body: { enabled?: boolean }) => void;
	onRefresh: () => void;
	onDelete: () => void;
}) {
	return (
		<div className="bg-muted/30 flex flex-col gap-2 rounded-lg border p-3">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<span className="truncate text-sm font-medium">{repository.name}</span>
						{repository.hasToken ? (
							<KeyRound className="text-primary size-3.5 shrink-0" aria-label={m.admin_plugins_repositories_token_set()} />
						) : (
							<LockOpen className="text-muted-foreground size-3.5 shrink-0" aria-label={m.admin_plugins_repositories_no_token()} />
						)}
					</div>
					<p className="text-muted-foreground truncate font-mono text-xs">{repository.url}</p>
					<p className="text-muted-foreground mt-0.5 text-xs">
						{repository.lastRefreshedAt
							? m.admin_plugins_repositories_last_refreshed({ date: formatDateTime(repository.lastRefreshedAt) })
							: m.admin_plugins_repositories_never_refreshed()}
					</p>
				</div>
				<div className="flex shrink-0 items-center gap-1.5">
					<Switch
						checked={repository.enabled}
						disabled={isBusy}
						aria-label={m.admin_plugins_repositories_toggle_named({ name: repository.name })}
						onCheckedChange={(enabled) => onUpdate({ enabled })}
					/>
					<Button
						tone="muted"
						variant={isEditing ? "secondary" : "ghost"}
						size="icon"
						disabled={isBusy}
						aria-label={m.admin_plugins_repositories_edit_named({ name: repository.name })}
						title={m.admin_plugins_repositories_edit()}
						onClick={onEdit}
					>
						<Pencil className="size-3.5" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						disabled={isBusy}
						aria-label={m.admin_plugins_repositories_refresh_named({ name: repository.name })}
						title={m.admin_plugins_repositories_refresh()}
						onClick={onRefresh}
					>
						<RefreshCw className="size-3.5" />
					</Button>
					<ConfirmAction
						trigger={
							<Button
								variant="destructive-ghost"
								size="icon"
								disabled={isBusy}
								aria-label={m.admin_plugins_repositories_remove_named({ name: repository.name })}
								title={m.admin_plugins_repositories_remove()}
							>
								<Trash2 className="size-3.5" />
							</Button>
						}
						title={m.admin_plugins_repositories_remove_confirm_title({ name: repository.name })}
						description={m.admin_plugins_repositories_remove_confirm_description()}
						confirmLabel={m.admin_plugins_repositories_remove()}
						onConfirm={onDelete}
					/>
				</div>
			</div>
			{repository.lastErrorCode && (
				<p className="text-destructive text-xs wrap-break-word">
					{m.admin_plugins_repositories_last_error_value({
						error: translateCode(repository.lastErrorCode, m.plugin_repository_unavailable()),
					})}
				</p>
			)}
		</div>
	);
}
