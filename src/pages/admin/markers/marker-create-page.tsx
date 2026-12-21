import { useNavigate } from "@tanstack/react-router";

import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { MarkerForm } from "./components/marker-form";
import { useMarkerOperations } from "./hooks/use-marker-operations";

/** Full-page marker creation; deletion remains a confirmation on the list. */
export default function MarkerCreatePage() {
	const navigate = useNavigate();
	const { saveMarker, isPending } = useMarkerOperations();

	usePageTitle(m.admin_markers_add());

	return (
		<AdminEditorPage backTo="/admin/markers" backLabel={m.common_back()} title={m.admin_markers_add()}>
			<MarkerForm
				editingMarker={null}
				isPending={isPending}
				onCancel={() => detach(navigate({ to: "/admin/markers" }))}
				onSubmit={(data) =>
					detach(async () => {
						await saveMarker(data, null);
						await navigate({ to: "/admin/markers" });
					})
				}
			/>
		</AdminEditorPage>
	);
}
