import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { useAdminDeleteSubtitle, useAdminSubtitle } from "@/client/hooks/use-admin-subtitles";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import {
	AdminBackLink,
	AdminDangerZone,
	AdminEditorLoadingFrame,
	AdminEditorPage,
	AdminInfoPanel,
	AdminSection,
	EditorMessage,
} from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatFullDateTime } from "@/utils/format-utils";
import { safeExternalHref } from "@/utils/safe-link";

import { SubtitleEditForm } from "./components/subtitle-edit-form";

/** Retryable note shown above the mounted detail while a refetch with cached data fails. */
function SubtitleRefetchNote({ isError, onRetry }: { isError: boolean; onRetry: () => void }) {
	if (!isError) return null;

	return <EditorMessage message={m.admin_subtitles_failed_to_fetch()} onRetry={onRetry} />;
}

function DetailField({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="border-border/60 bg-muted/20 rounded-lg border p-3">
			<p className="text-muted-foreground text-xs">{label}</p>
			<div className="text-foreground mt-0.5 text-sm font-medium">{value}</div>
		</div>
	);
}

/** Full subtitle detail page: metadata, serve/download links and the inline edit panel. */
export default function SubtitleDetailPage() {
	const { id } = useParams({ from: "/admin/subtitles/$id" });
	const { edit } = useSearch({ from: "/admin/subtitles/$id" });
	const navigate = useNavigate();
	const { data: subtitle, isLoading, isError, error, refetch } = useAdminSubtitle(id, true);
	const deleteMutation = useAdminDeleteSubtitle();

	usePageTitle(subtitle?.label ?? subtitle?.language ?? m.admin_subtitles_details());

	const goToList = () => detach(navigate({ to: "/admin/subtitles" }));
	const goToDetail = () => detach(navigate({ to: "/admin/subtitles/$id", params: { id }, replace: true }));

	if (isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/subtitles"
				backLabel={m.common_back()}
				title={m.admin_subtitles_details()}
				label={m.admin_subtitles_details()}
			/>
		);
	}

	if (isError && subtitle === undefined) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/subtitles" label={m.common_back()} />
				<AppErrorState error={error} onRetry={() => detach(refetch())} />
			</div>
		);
	}

	if (!subtitle) {
		return (
			<div className="flex flex-col gap-6">
				<AdminBackLink to="/admin/subtitles" label={m.common_back()} />
				<AppEmptyState title={m.admin_subtitles_none()} description={m.admin_subtitles_no_matches()} />
			</div>
		);
	}

	const contentUrl = safeExternalHref(subtitle.contentUrl);

	return (
		<AdminEditorPage backTo="/admin/subtitles" backLabel={m.common_back()} title={subtitle.label ?? subtitle.language}>
			<SubtitleRefetchNote isError={isError} onRetry={() => detach(refetch())} />
			<AdminSection title={m.admin_subtitles_details()}>
				<div className="flex flex-col gap-4">
					<div className="flex flex-col gap-1">
						<p className="text-foreground text-sm font-semibold">{subtitle.label ?? subtitle.language}</p>
						<p className="text-muted-foreground text-xs">{subtitle.language}</p>
					</div>

					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<DetailField label={m.media_format()} value={subtitle.format} />
						<DetailField
							label={m.admin_subtitles_type()}
							value={subtitle.type === "embedded" ? m.admin_subtitles_embedded() : m.admin_subtitles_external()}
						/>
						<DetailField label={m.admin_subtitles_default()} value={subtitle.isDefault ? m.common_yes() : m.common_no()} />
						<DetailField label={m.admin_media_forced_badge()} value={subtitle.isForced ? m.common_yes() : m.common_no()} />
						{subtitle.streamIndex !== null && (
							<DetailField label={m.admin_subtitles_stream_index()} value={<span className="font-mono">{subtitle.streamIndex}</span>} />
						)}
						<DetailField
							label={m.admin_subtitles_media_file_id()}
							value={<span className="font-mono text-xs">{subtitle.mediaFileId}</span>}
						/>
					</div>

					<div className="flex flex-wrap gap-2">
						<Button
							size="sm"
							variant="outline"
							nativeButton={false}
							render={<Link to="/admin/media/$id" params={{ id: subtitle.mediaFileId }} />}
						>
							{m.admin_subtitles_open_media_file()}
						</Button>
						{contentUrl && (
							<>
								<Button
									size="sm"
									variant="outline"
									nativeButton={false}
									render={<a href={contentUrl} target="_blank" rel="noopener noreferrer" aria-label={m.admin_subtitles_serve_content()} />}
								>
									<ExternalLink className="size-3.5" />
									{m.admin_subtitles_serve_content()}
								</Button>
								<Button
									size="sm"
									variant="outline"
									nativeButton={false}
									render={<a href={contentUrl} download aria-label={m.admin_subtitles_download_content()} />}
								>
									<Download className="size-3.5" />
									{m.admin_subtitles_download_content()}
								</Button>
							</>
						)}
					</div>

					<div className="text-muted-foreground flex flex-wrap gap-4 text-xs">
						<span>{m.common_created_at_value({ date: formatFullDateTime(subtitle.createdAt) })}</span>
						<span>{m.admin_subtitles_modified_at({ date: formatFullDateTime(subtitle.updatedAt) })}</span>
					</div>
				</div>
			</AdminSection>

			<AdminInfoPanel
				key={edit === true ? "editing" : "details"}
				title={m.admin_subtitles_edit_dialog()}
				description={m.admin_subtitles_edit_metadata()}
				defaultOpen={edit === true}
			>
				<SubtitleEditForm key={subtitle.id} subtitle={subtitle} onSaved={goToDetail} onCancel={goToDetail} />
			</AdminInfoPanel>

			<AdminDangerZone title={m.admin_subtitles_delete_one_title()} description={m.admin_subtitles_delete_one_description()}>
				<ConfirmAction
					trigger={
						<Button variant="destructive-outline" size="sm">
							<Trash2 className="size-3.5" />
							{m.common_delete()}
						</Button>
					}
					title={m.admin_subtitles_delete_one_title()}
					description={m.admin_subtitles_delete_one_description()}
					confirmLabel={m.common_delete()}
					onConfirm={async () => {
						await deleteMutation.mutateAsync(subtitle.id);
						goToList();
					}}
				/>
			</AdminDangerZone>
		</AdminEditorPage>
	);
}
