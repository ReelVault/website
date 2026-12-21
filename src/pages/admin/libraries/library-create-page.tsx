import { useNavigate } from "@tanstack/react-router";

import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { CreateLibraryForm } from "./components/create-library-form";

/** Full-page library creation; only destructive confirmations belong in dialogs. */
export default function LibraryCreatePage() {
	const navigate = useNavigate();
	usePageTitle(m.admin_libraries_create_heading());

	return (
		<AdminEditorPage backTo="/admin/libraries" backLabel={m.admin_libraries_back_to_list()} title={m.admin_libraries_create_heading()}>
			<CreateLibraryForm onClose={() => detach(navigate({ to: "/admin/libraries" }))} />
		</AdminEditorPage>
	);
}
