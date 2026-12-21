import type { AdminUser } from "@reelvault/sdk";
import { Key, Trash2, UserCog } from "lucide-react";
import { useState } from "react";

import { useAdminDeleteUserPreview } from "@/client/hooks/use-admin-delete-preview";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";

import { DeleteImpactSummary } from "../../components/delete-impact-summary";
import { ROLE_TOGGLE_LABELS } from "../../user-role";

interface UserManagementCardProps {
	user?: AdminUser | null;
	isLoading: boolean;
	isUpdating: boolean;
	isDeleting: boolean;
	onToggleRole: () => void;
	onToggleBan: () => void;
	onOpenPassword: () => void;
	onRemoveUser: () => void;
}

export function UserManagementCard({
	user,
	isLoading,
	isUpdating,
	isDeleting,
	onToggleRole,
	onToggleBan,
	onOpenPassword,
	onRemoveUser,
}: UserManagementCardProps) {
	const [confirmOpen, setConfirmOpen] = useState(false);
	const previewQuery = useAdminDeleteUserPreview(confirmOpen ? user?.id : null);
	const canConfirm = previewQuery.data !== undefined && !previewQuery.isFetching && !previewQuery.isPending;
	if (isLoading) return <Skeleton className="h-32" />;

	if (!user) return null;

	const manage = user.actions?.manage;
	const remove = user.actions?.delete;

	return (
		<Card>
			<CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-start sm:justify-between">
				<div className="flex flex-col gap-1">
					<CardTitle>{m.admin_users_account_management()}</CardTitle>
					<CardDescription>{m.admin_users_role_access_description()}</CardDescription>
				</div>
			</CardHeader>
			<CardContent size="spacious" className="flex flex-wrap items-center gap-3">
				<AsyncButton
					size="sm"
					variant="outline"
					isPending={isUpdating}
					pendingLabel={m.common_saving_dots()}
					disabled={!actionAllowed(manage)}
					title={actionReason(manage)}
					onClick={onToggleRole}
				>
					<UserCog className="size-4" aria-hidden="true" /> {ROLE_TOGGLE_LABELS[user.role]()}
				</AsyncButton>
				<AsyncButton
					size="sm"
					variant={user.banned ? "outline" : "destructive"}
					isPending={isUpdating}
					pendingLabel={m.common_saving_dots()}
					disabled={!actionAllowed(manage)}
					title={actionReason(manage)}
					onClick={onToggleBan}
				>
					{user.banned ? m.admin_users_unblock_account() : m.admin_users_block_account()}
				</AsyncButton>
				<Button size="sm" variant="outline" onClick={onOpenPassword}>
					<Key className="size-4" aria-hidden="true" /> {m.admin_users_change_password()}
				</Button>
				<ConfirmAction
					trigger={
						<Button size="sm" variant="destructive" disabled={!actionAllowed(remove) || isDeleting} title={actionReason(remove)}>
							<Trash2 className="size-4" aria-hidden="true" /> {m.admin_users_delete_account()}
						</Button>
					}
					title={m.admin_users_delete_account_confirm({ name: user.name })}
					description={
						<>
							<p>{m.admin_users_delete_account_warning()}</p>
							<DeleteImpactSummary
								impact={previewQuery.data}
								isLoading={previewQuery.isLoading || previewQuery.isPending}
								error={previewQuery.error}
								onRetry={() => detach(previewQuery.refetch())}
							/>
						</>
					}
					confirmLabel={m.admin_users_delete_account()}
					confirmDisabled={!canConfirm}
					open={confirmOpen}
					onOpenChange={setConfirmOpen}
					onConfirm={onRemoveUser}
				/>
				<ActionReason decision={manage} />
				{actionReason(remove) !== actionReason(manage) && <ActionReason decision={remove} />}
			</CardContent>
		</Card>
	);
}
