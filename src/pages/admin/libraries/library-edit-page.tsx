import { useNavigate, useParams } from "@tanstack/react-router";

import { useAdminLibraries, useLibraryHealth } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminEditorLoadingFrame, AdminEditorPage, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { EditLibraryForm } from "./components/edit-library-form";
import { invalidLibraryPathCount, libraryPathHealthById } from "./components/library-health-utils";

export default function LibraryEditPage() {
	const { id } = useParams({ from: "/admin/libraries/$id/" });
	const navigate = useNavigate();
	const { libraries, hasData, isLoading, error, refetch } = useAdminLibraries();
	const healthQuery = useLibraryHealth();
	const health = healthQuery.data?.data.find((item) => item.libraryId === id);
	const library = libraries.find((lib) => lib.id === id);

	usePageTitle(library?.name ?? m.admin_libraries_edit_library());

	const goToLibraries = () => detach(navigate({ to: "/admin/libraries" }));

	if (isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/libraries"
				backLabel={m.admin_libraries_back_to_list()}
				title={m.admin_libraries_edit_library()}
				label={m.admin_libraries_edit_library()}
			/>
		);
	}

	if (error && !hasData) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/libraries" label={m.admin_libraries_back_to_list()} />
				<AppErrorState title={m.admin_libraries_failed_to_fetch()} error={error} onRetry={() => detach(refetch())} />
			</div>
		);
	}

	if (!library) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/libraries" label={m.admin_libraries_back_to_list()} />
				<AppEmptyState title={m.web_library_not_found()} />
			</div>
		);
	}

	return (
		<AdminEditorPage backTo="/admin/libraries" backLabel={m.admin_libraries_back_to_list()} title={m.admin_libraries_edit_library()}>
			{error && <EditorMessage message={m.admin_libraries_failed_to_fetch()} onRetry={() => detach(refetch())} />}
			{healthQuery.isError && (
				<AppErrorState
					title={m.admin_libraries_health_failed_fetch()}
					error={healthQuery.error}
					onRetry={() => detach(healthQuery.refetch())}
				/>
			)}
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
