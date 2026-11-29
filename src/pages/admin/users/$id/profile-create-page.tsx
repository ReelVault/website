import { useNavigate, useParams } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { useAdminUserProfiles } from "@/client/hooks/use-admin-user-profiles";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminInfoPanel } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { CreateProfileForm } from "./components/create-profile-form";

/** Full-page profile creation for one account; the detail page only links here. */
export default function ProfileCreatePage() {
	const { id } = useParams({ from: "/admin/users/$id_/profiles/new" });
	const navigate = useNavigate();
	const { createProfile, isCreating } = useAdminUserProfiles(id);
	usePageTitle(m.admin_users_create_profile());

	const goToAccount = () => detach(navigate({ to: "/admin/users/$id", params: { id } }));

	return (
		<AdminEditorPage
			backTo="/admin/users/$id"
			backLabel={m.admin_users_back_to_account()}
			backParams={{ id }}
			icon={UserRound}
			eyebrow={m.admin_users_accounts()}
			title={m.admin_users_create_profile()}
			description={m.admin_users_add_profile_desc()}
			aside={
				<AdminInfoPanel title={m.admin_users_profile_form_title()} description={m.admin_users_profile_form_desc()} defaultOpen>
					<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_users_pin_optional_hint()}</p>
				</AdminInfoPanel>
			}
		>
			<CreateProfileForm onCreate={createProfile} onCancel={goToAccount} isCreating={isCreating} />
		</AdminEditorPage>
	);
}
