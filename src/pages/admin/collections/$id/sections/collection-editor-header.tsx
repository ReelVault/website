import { AdminBackLink, AdminPageHeader } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

/** The sticky bottom bar of the editor holds the only Save button, so the header carries just navigation. */
export function CollectionEditorHeader() {
	return (
		<>
			<AdminBackLink to="/admin/collections" label={m.admin_collections_back_to_list()} />

			<AdminPageHeader title={m.admin_collections_edit_collections()} />
		</>
	);
}
