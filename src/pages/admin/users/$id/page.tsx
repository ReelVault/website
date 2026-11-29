import { useNavigate, useParams } from "@tanstack/react-router";
import { ArrowRightLeft, Plus } from "lucide-react";
import { useState } from "react";
import { useAdminDeleteUser, useAdminUser } from "@/client/hooks/use-admin-user";
import { useAdminUserProfiles } from "@/client/hooks/use-admin-user-profiles";
import { useAdminUserFull } from "@/client/hooks/use-admin-users";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { BanUserDialog } from "../components/ban-user-dialog";
import { blockAccount, toggleAccountRole, unblockAccount } from "../user-account-actions";
import { ChangePasswordDialog } from "./components/change-password-dialog";
import { CreateProfileDialog } from "./components/create-profile-dialog";
import { ProfileCard } from "./components/profile-card";
import { ProgressTransferDialog } from "./components/progress-transfer-dialog";
import { UserAccountHeader } from "./sections/user-account-header";
import { UserManagementCard } from "./sections/user-management-card";
import { UserSessionsSection } from "./sections/user-sessions-section";

const SKELETON_KEYS = ["1", "2", "3"] as const;

export default function AdminUserProfilesPage() {
	const params = useParams({ from: "/admin/users/$id" });
	const navigate = useNavigate();
	const fullUserQuery = useAdminUserFull(params.id);
	const {
		profiles: fallbackProfiles,
		error: profilesError,
		refetch: refetchProfiles,
		createProfile,
		updateProfile,
		deleteProfile,
		setPassword,
		isCreating,
		isSaving,
		isDeleting,
		isSettingPassword,
	} = useAdminUserProfiles(params.id);
	const { user: fallbackUser, updateUser, isUpdating } = useAdminUser(params.id);
	const deleteUserMutation = useAdminDeleteUser();
	const [createOpen, setCreateOpen] = useState(false);
	const [passwordOpen, setPasswordOpen] = useState(false);
	const [transferOpen, setTransferOpen] = useState(false);
	const [banOpen, setBanOpen] = useState(false);

	const user = fullUserQuery.data?.user ?? fallbackUser;
	const profiles = fullUserQuery.data?.profiles ?? fallbackProfiles;
	const isLoading = fullUserQuery.isLoading && !user;
	const isUserLoading = isLoading;
	const error = fullUserQuery.error ?? profilesError;
	const refetch = async () => {
		await Promise.all([fullUserQuery.refetch(), refetchProfiles()]);
	};

	const toggleBan = async () => {
		if (!user) return;

		if (user.banned) {
			await unblockAccount({ user, update: updateUser });

			return;
		}

		setBanOpen(true);
	};

	const confirmBan = async (reason: string | null) => {
		if (!user) return;

		if (await blockAccount({ user, update: updateUser }, reason)) setBanOpen(false);
	};

	const toggleRole = async () => {
		if (!user) return;

		await toggleAccountRole({ user, update: updateUser });
	};

	const removeUser = async () => {
		if (!user) return;

		// The delete hook reports a failure itself.
		const deleted = await deleteUserMutation.mutateAsync(user.id).then(
			() => true,
			() => false,
		);
		if (deleted) await navigate({ to: "/admin/users" });
	};

	return (
		<div className="flex flex-col gap-6">
			<UserAccountHeader user={user} />

			<UserManagementCard
				user={user}
				isLoading={isUserLoading}
				isUpdating={isUpdating}
				isDeleting={deleteUserMutation.isPending}
				onToggleRole={() => detach(toggleRole)}
				onToggleBan={() => detach(toggleBan)}
				onOpenPassword={() => setPasswordOpen(true)}
				onRemoveUser={() => detach(removeUser)}
			/>

			{user && <UserSessionsSection userId={user.id} />}

			{error && <AppErrorState title={m.admin_users_failed_to_fetch_profiles()} error={error} onRetry={() => detach(refetch)} />}

			{isLoading && (
				<div className="flex flex-col gap-4">
					{SKELETON_KEYS.map((key) => (
						<Skeleton key={key} className="h-44" />
					))}
				</div>
			)}

			{!(isLoading || error) && profiles.length === 0 && (
				<AppEmptyState
					title={m.admin_users_no_profiles()}
					description={m.admin_users_create_first_profile_hint()}
					action={
						<Button onClick={() => setCreateOpen(true)}>
							<Plus className="size-4" aria-hidden="true" /> {m.admin_users_create_profile()}
						</Button>
					}
				/>
			)}

			<div className="flex flex-col gap-5">
				{profiles.length > 0 && (
					<div className="flex flex-wrap gap-2">
						<Button onClick={() => setCreateOpen(true)}>
							<Plus className="size-4" aria-hidden="true" /> {m.admin_users_create_profile()}
						</Button>
						<Button variant="outline" onClick={() => setTransferOpen(true)}>
							<ArrowRightLeft className="size-4" aria-hidden="true" /> {m.admin_users_transfer_progress_button()}
						</Button>
					</div>
				)}
				{profiles.map((profile) => (
					<ProfileCard
						key={profile.id}
						userId={params.id}
						profile={profile}
						onSave={updateProfile}
						onDelete={deleteProfile}
						disabled={isSaving || isDeleting}
						isSaving={isSaving}
					/>
				))}
			</div>

			<CreateProfileDialog open={createOpen} onOpenChange={setCreateOpen} onCreate={createProfile} isCreating={isCreating} />
			<ProgressTransferDialog open={transferOpen} onOpenChange={setTransferOpen} userId={params.id} profiles={profiles} />
			<ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} onSubmit={setPassword} isPending={isSettingPassword} />
			<BanUserDialog
				userName={banOpen ? (user?.name ?? null) : null}
				isPending={isUpdating}
				onOpenChange={setBanOpen}
				onConfirm={(reason) => detach(() => confirmBan(reason))}
			/>
		</div>
	);
}
