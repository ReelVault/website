import { useNavigate, useParams } from "@tanstack/react-router";
import { Layers } from "lucide-react";
import { useAdminLibraries, useLibraryHealth } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppLoadingState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminEditorPage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { EditLibraryForm } from "./components/edit-library-form";
import { invalidLibraryPathCount, libraryPathHealthById } from "./components/library-health-utils";

export default function LibraryEditPage() {
	const { id } = useParams({ from: "/admin/libraries/$id/" });
	const navigate = useNavigate();
	const { libraries, isLoading } = useAdminLibraries();
	const health = useLibraryHealth().data?.data.find((item) => item.libraryId === id);
	const library = libraries.find((lib) => lib.id === id);

	usePageTitle(library?.name ?? m.admin_libraries_edit_library());

	const goToLibraries = () => detach(navigate({ to: "/admin/libraries" }));

	if (isLoading) return <AppLoadingState label={m.admin_libraries_edit_library()} className="min-h-screen" />;

	if (!library) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/libraries" label={m.admin_libraries_back_to_list()} />
				<AppEmptyState title={m.web_library_not_found()} />
			</div>
		);
	}

	return (
		<AdminEditorPage
			backTo="/admin/libraries"
			backLabel={m.admin_libraries_back_to_list()}
			icon={Layers}
			eyebrow={m.admin_libraries_resource_management()}
			title={m.admin_libraries_edit_library()}
			description={m.admin_libraries_edit_desc()}
		>
			<EditLibraryForm
				key={library.id}
				library={library}
				onClose={goToLibraries}
				pathHealthById={libraryPathHealthById(health)}
				invalidPathCount={invalidLibraryPathCount(health)}
			/>
		</AdminEditorPage>
	);
}
