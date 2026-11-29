import { useNavigate } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { usePluginCatalog } from "@/client/hooks/use-plugin-catalog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminFormSection, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFileSize } from "@/utils/file-utils";
import { PluginUploadForm } from "./components/plugin-upload-form";
import { PluginUploadStatusList } from "./components/plugin-upload-progress";

/** Full-page archive install: pick files, then watch the server-side check and install results inline. */
export default function PluginUploadPage() {
	const navigate = useNavigate();
	const { installArchive, archiveEntries, archiveSummary, isInstallingArchive, clearArchiveEntries } = usePluginCatalog();

	usePageTitle(m.admin_plugins_upload_page_title());

	return (
		<AdminEditorPage
			backTo="/admin/plugins"
			backLabel={m.common_back()}
			icon={Upload}
			eyebrow={m.plugins_requests_server_extensions()}
			title={m.admin_plugins_upload_page_title()}
			description={m.admin_plugins_upload_page_description()}
		>
			<AdminFormSection title={m.admin_plugins_upload_form_title()} description={m.admin_plugins_upload_dialog_description()} icon={Upload}>
				<PluginUploadForm
					onInstall={(files) => detach(installArchive(files))}
					isBusy={isInstallingArchive}
					onCancel={() => detach(navigate({ to: "/admin/plugins" }))}
				/>
			</AdminFormSection>

			{archiveEntries.length > 0 && (
				<AdminSection
					title={m.admin_plugins_upload_results_title()}
					actions={
						<Button type="button" variant="ghost" size="sm" disabled={isInstallingArchive} onClick={clearArchiveEntries}>
							{m.common_close()}
						</Button>
					}
				>
					{archiveSummary && (
						<Progress value={archiveSummary.overallPercent} aria-label={m.common_progress()} className="w-full gap-1.5">
							<div className="text-muted-foreground flex w-full justify-between gap-1 text-xs font-medium">
								<span>
									{m.admin_plugins_upload_overall_stats({
										percent: archiveSummary.overallPercent,
										uploaded: formatFileSize(archiveSummary.uploadedBytes),
										total: formatFileSize(archiveSummary.totalBytes),
									})}
								</span>
								{archiveSummary.etaSeconds !== null && (
									<span className="text-primary font-bold">{m.admin_plugins_upload_eta({ seconds: archiveSummary.etaSeconds })}</span>
								)}
							</div>
						</Progress>
					)}
					<PluginUploadStatusList entries={archiveEntries} currentEntryId={archiveSummary?.currentEntry?.id} />
				</AdminSection>
			)}
		</AdminEditorPage>
	);
}
