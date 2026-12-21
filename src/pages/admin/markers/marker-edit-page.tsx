import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { useAdminFileMarkers } from "@/client/hooks/use-admin-markers";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminEditorLoadingFrame, AdminEditorPage, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { MarkerForm } from "./components/marker-form";
import { useMarkerOperations } from "./hooks/use-marker-operations";

/** The edit route carries the media file id in search: the server has no marker-by-id endpoint. */
export default function MarkerEditPage() {
	const { id } = useParams({ from: "/admin/markers/$id" });
	const { file } = useSearch({ from: "/admin/markers/$id" });
	const navigate = useNavigate();
	const { data: markers, isLoading, isError, error, refetch } = useAdminFileMarkers(file ?? "", file !== undefined);
	const { saveMarker, isPending } = useMarkerOperations();
	const marker = markers?.find((item) => item.id === id);

	usePageTitle(m.admin_markers_editing());

	const goToList = () => detach(navigate({ to: "/admin/markers" }));

	if (file === undefined) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/markers" label={m.common_back()} />
				<AppEmptyState title={m.admin_markers_none_registered()} description={m.admin_markers_no_results_for_filters()} />
			</div>
		);
	}

	if (isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/markers"
				backLabel={m.common_back()}
				title={m.admin_markers_editing()}
				label={m.admin_markers_editing()}
			/>
		);
	}

	if (isError && markers === undefined) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/markers" label={m.common_back()} />
				<AppErrorState error={error} onRetry={() => detach(refetch())} />
			</div>
		);
	}

	if (!marker) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/markers" label={m.common_back()} />
				<AppEmptyState title={m.admin_markers_none_registered()} description={m.admin_markers_no_results_for_filters()} />
			</div>
		);
	}

	return (
		<AdminEditorPage backTo="/admin/markers" backLabel={m.common_back()} title={m.admin_markers_editing()}>
			{isError && <EditorMessage message={m.admin_markers_failed_to_fetch()} onRetry={() => detach(refetch())} />}
			<MarkerForm
				key={marker.id}
				editingMarker={marker}
				isPending={isPending}
				onCancel={goToList}
				onSubmit={(data) =>
					detach(async () => {
						await saveMarker(data, marker);
						await navigate({ to: "/admin/markers" });
					})
				}
			/>
		</AdminEditorPage>
	);
}
