import { Link, useNavigate, useParams } from "@tanstack/react-router";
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
import { ProfileCard } from "./components/profile-card";
import { UserAccountHeader } from "./sections/user-account-header";
import { UserManagementCard } from "./sections/user-management-card";
import { UserSessionsSection } from "./sections/user-sessions-section";

const SKELETON_KEYS = ["1", "2", "3"] as const;

/** The full error screen belongs only to a read that delivered nothing: neither the composite payload nor the fallback profiles are cached. */
function shouldShowProfilesError(error: Error | null, hasComposite: boolean, hasFallbackProfiles: boolean): boolean {
	return error !== null && !hasComposite && !hasFallbackProfiles;
}

export default function AdminUserProfilesPage() {
	const params = useParams({ from: "/admin/users/$id" });
	const navigate = useNavigate();
	const fullUserQuery = useAdminUserFull(params.id);
	// The composite already reads the user row and profiles in parallel; the
	// separate fallback reads stay off unless that read fails without data, so
	// the detail page never duplicates either request.
	const useFallbackReads = fullUserQuery.isError && fullUserQuery.data === undefined;
	const {
		profiles: fallbackProfiles,
		hasData: profilesHasData,
		error: profilesError,
		refetch: refetchProfiles,
		updateProfile,
		deleteProfile,
		isSaving,
		isDeleting,
	} = useAdminUserProfiles(params.id, { enabled: useFallbackReads });
	const { user: fallbackUser, updateUser, isUpdating } = useAdminUser(params.id, { enabled: useFallbackReads });
	const deleteUserMutation = useAdminDeleteUser();
	const [banOpen, setBanOpen] = useState(false);

	const user = fullUserQuery.data?.user ?? fallbackUser;
	const profiles = fullUserQuery.data?.profiles ?? fallbackProfiles;
	const isLoading = fullUserQuery.isLoading && !user;
	const isUserLoading = isLoading;
	const error = fullUserQuery.error ?? profilesError;
	const showError = shouldShowProfilesError(error, fullUserQuery.data !== undefined, profilesHasData);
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
		<div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
			{/* Account and sessions sit in a narrow pane beside the profiles on wide screens. */}
			<div className="flex flex-col gap-6">
				<UserAccountHeader user={user} />

				<UserManagementCard
					user={user}
					isLoading={isUserLoading}
					isUpdating={isUpdating}
					isDeleting={deleteUserMutation.isPending}
					onToggleRole={() => detach(toggleRole)}
					onToggleBan={() => detach(toggleBan)}
					onOpenPassword={() => detach(navigate({ to: "/admin/users/$id/password", params: { id: params.id } }))}
					onRemoveUser={() => detach(removeUser)}
				/>

				{user && <UserSessionsSection userId={user.id} />}
			</div>

			<div className="flex min-w-0 flex-col gap-6">
				{showError && <AppErrorState title={m.admin_users_failed_to_fetch_profiles()} error={error} onRetry={() => detach(refetch)} />}

				{isLoading && (
					<div className="flex flex-col gap-4">
						{SKELETON_KEYS.map((key) => (
							<Skeleton key={key} className="h-44" />
						))}
					</div>
				)}

				{!(isLoading || showError) && profiles.length === 0 && (
					<AppEmptyState
						title={m.admin_users_no_profiles()}
						description={m.admin_users_create_first_profile_hint()}
						action={
							<Button nativeButton={false} render={<Link to="/admin/users/$id/profiles/new" params={{ id: params.id }} />}>
								<Plus className="size-4" aria-hidden="true" /> {m.admin_users_create_profile()}
							</Button>
						}
					/>
				)}

				<div className="flex flex-col gap-5">
					{profiles.length > 0 && (
						<div className="flex flex-wrap gap-2">
							<Button nativeButton={false} render={<Link to="/admin/users/$id/profiles/new" params={{ id: params.id }} />}>
								<Plus className="size-4" aria-hidden="true" /> {m.admin_users_create_profile()}
							</Button>
							<Button
								variant="outline"
								nativeButton={false}
								render={<Link to="/admin/users/$id/progress-transfer" params={{ id: params.id }} />}
							>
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
			</div>

			<BanUserDialog
				userName={banOpen ? (user?.name ?? null) : null}
				isPending={isUpdating}
				onOpenChange={setBanOpen}
				onConfirm={(reason) => detach(() => confirmBan(reason))}
			/>
		</div>
	);
}
