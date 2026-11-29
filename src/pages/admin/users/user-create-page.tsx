import { useNavigate } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { useAdminUsers } from "@/client/hooks/use-admin-users";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { CreateUserForm } from "./components/create-user-form";

/** Full-page account creation; the list only links here. */
export default function UserCreatePage() {
	const navigate = useNavigate();
	const { createUser, isCreating } = useAdminUsers({ search: "" });
	usePageTitle(m.admin_users_create_account());

	const goToList = () => detach(navigate({ to: "/admin/users" }));

	const handleCreate = async (body: Parameters<typeof createUser>[0]): Promise<boolean> => {
		try {
			const created = await createUser(body);
			toast.success(m.admin_users_account_created_named({ name: created.name }));
			goToList();

			return true;
		} catch (error) {
			toastError(m.admin_users_failed_to_create(), error);

			return false;
		}
	};

	return (
		<AdminEditorPage
			backTo="/admin/users"
			backLabel={m.admin_users_back_to_users()}
			icon={Users}
			eyebrow={m.admin_users_accounts()}
			title={m.admin_users_create_account()}
			description={m.admin_users_account_signup_desc()}
		>
			<CreateUserForm onCreate={handleCreate} onCancel={goToList} isCreating={isCreating} />
		</AdminEditorPage>
	);
}
