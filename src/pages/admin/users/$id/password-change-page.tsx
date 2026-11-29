import { useNavigate, useParams } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { useAdminUserProfiles } from "@/client/hooks/use-admin-user-profiles";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminInfoPanel } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { ChangePasswordForm } from "./components/change-password-form";

/** Admin password change lives on its own page; account access stays server-owned. */
export default function PasswordChangePage() {
	const { id } = useParams({ from: "/admin/users/$id_/password" });
	const navigate = useNavigate();
	const { setPassword, isSettingPassword } = useAdminUserProfiles(id);
	usePageTitle(m.admin_users_change_password());

	const goToAccount = () => detach(navigate({ to: "/admin/users/$id", params: { id } }));

	return (
		<AdminEditorPage
			backTo="/admin/users/$id"
			backLabel={m.admin_users_back_to_account()}
			backParams={{ id }}
			icon={KeyRound}
			eyebrow={m.admin_users_role_security()}
			title={m.admin_users_change_password()}
			description={m.admin_users_set_password_desc()}
			aside={
				<AdminInfoPanel title={m.admin_users_password_rules_title()} description={m.admin_users_password_rules_desc()} defaultOpen>
					<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_users_password_2fa_note()}</p>
				</AdminInfoPanel>
			}
		>
			<ChangePasswordForm onSubmit={setPassword} onCancel={goToAccount} isPending={isSettingPassword} />
		</AdminEditorPage>
	);
}
