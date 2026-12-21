import type { MediaFileByIdResponse } from "@reelvault/sdk";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";

import { useAdminMediaFile, useAdminRefreshMediaFile, useAdminUpdateMediaFile, useMediaFileLibrary } from "@/client/hooks/use-admin-media";
import { AppErrorState } from "@/components/app-states";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { EditorHeaderSkeleton } from "@/pages/admin/_components/editor-header-skeleton";
import { EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { type FormState, MediaFileForm } from "./_components/media-file-form";
import { MediaFileHeader } from "./_components/media-file-header";
import { MediaFileSidebar } from "./_components/media-file-sidebar";

const emptyForm: FormState = {
	edition: "",
	qualityTag: "",
	source: "",
	fileName: "",
	filePath: "",
	formatName: "",
	duration: "",
	size: "",
	bitRate: "",
	isEnabled: true,
	isDefault: false,
};

/** The editable form state for one media file: absent optional fields edit as empty text. */
function formFromMediaFile(mediaFile: MediaFileByIdResponse): FormState {
	return {
		edition: mediaFile.edition ?? "",
		qualityTag: mediaFile.qualityTag ?? "",
		source: mediaFile.source ?? "",
		fileName: mediaFile.fileName,
		filePath: mediaFile.configuration?.filePath ?? "",
		formatName: mediaFile.formatName ?? "",
		duration: mediaFile.duration?.toString() ?? "",
		size: mediaFile.size?.toString() ?? "",
		bitRate: mediaFile.bitRate?.toString() ?? "",
		isEnabled: mediaFile.isEnabled,
		isDefault: mediaFile.isDefault,
	};
}

export default function MediaFileEditor() {
	const { id: mediaFileId } = useParams({ from: "/admin/media/$id" });
	const [form, setForm] = useState<FormState>(emptyForm);

	const mediaQuery = useAdminMediaFile(mediaFileId);
	// `GET /media-files/:id` returns `libraryId`, not the library relation; resolve it for the
	// header/sidebar that read the library name and type.
	const libraryQuery = useMediaFileLibrary(mediaQuery.data?.libraryId);
	const { updateMediaFile, isUpdating } = useAdminUpdateMediaFile();
	const { refreshMediaFile, isRefreshing, refreshStatus } = useAdminRefreshMediaFile();

	const mediaFile = mediaQuery.data;
	const [syncedMediaFile, setSyncedMediaFile] = useState<typeof mediaFile>();
	if (mediaFile !== syncedMediaFile) {
		setSyncedMediaFile(mediaFile);
		if (mediaFile) setForm(formFromMediaFile(mediaFile));
	}

	if (!mediaFileId) return <AppErrorState title={m.admin_media_no_identifier_back_to_list()} />;

	if (mediaQuery.isLoading || libraryQuery.isLoading) {
		return (
			<div className="flex flex-col gap-6">
				<EditorHeaderSkeleton />
				<Skeleton className="h-40 w-full" />
				<div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
					<Skeleton className="h-96 w-full lg:col-span-2" />
					<Skeleton className="h-96 w-full" />
				</div>
			</div>
		);
	}

	if (!mediaQuery.data) {
		return (
			<AppErrorState title={m.admin_media_failed_to_fetch_info()} error={mediaQuery.error} onRetry={() => detach(mediaQuery.refetch())} />
		);
	}

	if (!libraryQuery.data) {
		return (
			<AppErrorState
				title={m.admin_media_failed_to_fetch_info()}
				error={libraryQuery.error}
				onRetry={() => detach(libraryQuery.refetch())}
			/>
		);
	}

	const refetchFailed = () => {
		if (mediaQuery.isError) detach(mediaQuery.refetch());
		if (libraryQuery.isError) detach(libraryQuery.refetch());
	};

	const file = { ...mediaQuery.data, library: libraryQuery.data };
	const set = <K extends keyof FormState>(field: K, value: FormState[K]) => setForm((current) => ({ ...current, [field]: value }));

	const save = () => {
		detach(
			updateMediaFile({
				mediaFileId,
				body: {
					edition: form.edition.trim() || null,
					qualityTag: form.qualityTag.trim() || null,
					source: form.source.trim() || null,
					isEnabled: form.isEnabled,
					isDefault: form.isDefault,
				},
			}),
		);
	};

	return (
		<div className="flex flex-col gap-6">
			{(mediaQuery.isError || libraryQuery.isError) && (
				<EditorMessage message={m.admin_media_failed_to_fetch_info()} onRetry={refetchFailed} />
			)}
			<MediaFileHeader
				file={file}
				mediaFileId={mediaFileId}
				isRefreshing={isRefreshing}
				isUpdating={isUpdating}
				refreshStatus={refreshStatus}
				onRefresh={() => detach(refreshMediaFile(mediaFileId))}
				onSave={save}
			/>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<MediaFileForm form={form} file={file} onChange={set} />
				<MediaFileSidebar file={file} />
			</div>
		</div>
	);
}
