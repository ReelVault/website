import { useNavigate } from "@tanstack/react-router";
import { Layers } from "lucide-react";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminPageHeader } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { CreateLibraryForm } from "./components/create-library-form";

/** Full-page library creation; only destructive confirmations belong in dialogs. */
export default function LibraryCreatePage() {
	const navigate = useNavigate();
	usePageTitle(m.admin_libraries_create_heading());

	return (
		<div className="flex flex-col gap-6">
			<AdminBackLink to="/admin/libraries" label={m.common_back()} />
			<AdminPageHeader
				icon={Layers}
				eyebrow={m.admin_libraries_resource_management()}
				title={m.admin_libraries_create_heading()}
				description={m.admin_libraries_create_desc()}
			/>
			<CreateLibraryForm variant="page" onClose={() => detach(navigate({ to: "/admin/libraries" }))} />
		</div>
	);
}
