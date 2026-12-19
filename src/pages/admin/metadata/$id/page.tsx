import { useNavigate, useParams } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { useAdminMetadataEditor } from "@/client/hooks/use-admin-metadata-editor";
import { useRegenerateTrickplay } from "@/client/hooks/use-admin-trickplay";
import { LazyRender } from "@/components/lazy-render";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminBackLink, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import type { ArtworkPageType } from "@/types/search-params";
import { MetadataArtworkSection } from "./_components/metadata-artwork-section";
import { MetadataBasicInfoSection } from "./_components/metadata-basic-info-section";
import { MetadataEditorSkeleton } from "./_components/metadata-editor-skeleton";
import { MetadataHero } from "./_components/metadata-hero";
import { MetadataOverviewSection } from "./_components/metadata-overview-section";
import { MetadataProvidersSection } from "./_components/metadata-providers-section";
import { MetadataRatingsSection } from "./_components/metadata-ratings-section";
import { MetadataTaxonomySection } from "./_components/metadata-taxonomy-section";
import { MetadataTechnicalSection } from "./_components/metadata-technical-section";
import { useMetadataForm } from "./_components/use-metadata-form";

// Below-the-fold, query-carrying sections — deferred until scrolled near.
const MetadataMediaFilesSection = lazy(async () => ({
	default: (await import("./_components/metadata-media-files-section")).MetadataMediaFilesSection,
}));
const MetadataPeopleSection = lazy(async () => ({
	default: (await import("./_components/metadata-people-section")).MetadataPeopleSection,
}));

type MetadataEditorController = ReturnType<typeof useAdminMetadataEditor>;
type MetadataEditorData = NonNullable<MetadataEditorController["metadataQuery"]["data"]>;

export default function MetadataEditor() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id" });
	const navigate = useNavigate();

	const editor = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));

	if (!metadataId) {
		return <EditorMessage message={m.admin_metadata_no_identifier_back_to_list()} />;
	}

	if (editor.metadataQuery.isLoading) {
		return <MetadataEditorSkeleton />;
	}

	if (!editor.metadataQuery.data) {
		return <EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(editor.metadataQuery.refetch())} />;
	}

	const metadata = editor.metadataQuery.data;

	// Remount on id/version change so the form is always seeded synchronously from
	// the loaded metadata (TanStack Form `update` must never race an async reset).
	const versionKey = new Date(metadata.updatedAt).getTime();

	return (
		<div className="flex flex-col gap-6">
			{editor.metadataQuery.isError && (
				<EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(editor.metadataQuery.refetch())} />
			)}
			<MetadataEditorContent key={`${metadata.id}:${versionKey}`} metadataId={metadataId} metadata={metadata} editor={editor} />
		</div>
	);
}

function MetadataEditorContent({
	metadataId,
	metadata,
	editor,
}: {
	metadataId: string;
	metadata: MetadataEditorData;
	editor: MetadataEditorController;
}) {
	const navigate = useNavigate();
	const openPage = (
		to: "/admin/metadata/$id/identify" | "/admin/metadata/$id/merge" | "/admin/metadata/$id/split" | "/admin/metadata/$id/artwork",
	) => detach(() => navigate({ to, params: { id: metadataId } }));
	const openIdentifyPage = () => openPage("/admin/metadata/$id/identify");
	const openArtworkPage = (type: ArtworkPageType) =>
		detach(() => navigate({ to: "/admin/metadata/$id/artwork", params: { id: metadataId }, search: { type } }));

	const { updateMutation, deleteMutation, refreshMutation, refreshImagesMutation, deleteImageMutation } = editor;
	const generatePreviews = useRegenerateTrickplay();

	const { basic, overview, lockedFields, fieldErrors, setField, toggleFieldLock, handleLockAll, handleUnlockAll, handleSave } =
		useMetadataForm(metadata, updateMutation);

	return (
		<div className="flex flex-col gap-6">
			<div className="flex items-center gap-2">
				<AdminBackLink to="/admin/metadata" label={m.admin_metadata_back_to_list()} />
			</div>

			<MetadataHero
				metadata={metadata}
				lockedFields={lockedFields}
				onLockAll={handleLockAll}
				onUnlockAll={handleUnlockAll}
				onOpenArtworkPage={() => openPage("/admin/metadata/$id/artwork")}
				onOpenIdentifyPage={openIdentifyPage}
				onOpenMergePage={() => openPage("/admin/metadata/$id/merge")}
				onOpenSplitPage={() => openPage("/admin/metadata/$id/split")}
				onRefresh={() => refreshMutation.mutate()}
				onRefreshImages={() => refreshImagesMutation.mutate()}
				onGeneratePreviews={() => detach(generatePreviews.mutateAsync({ scope: "title", id: metadataId, force: false }))}
				onSave={() => detach(handleSave)}
				onDelete={() => deleteMutation.mutateAsync()}
				isRefreshing={refreshMutation.isPending}
				isRefreshingImages={refreshImagesMutation.isPending}
				isSaving={updateMutation.isPending}
				isDeleting={deleteMutation.isPending}
			/>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<div className="flex flex-col gap-6 lg:col-span-2">
					<MetadataBasicInfoSection
						basic={basic}
						lockedFields={lockedFields}
						errors={fieldErrors}
						onChange={setField}
						onToggleLock={toggleFieldLock}
					/>
					<MetadataOverviewSection
						overview={overview}
						onChange={(v) => setField("overview", v)}
						isLocked={lockedFields.includes("overview")}
						onToggleLock={toggleFieldLock}
					/>
					<MetadataProvidersSection metadata={metadata} onOpenIdentify={openIdentifyPage} />
					<MetadataRatingsSection metadata={metadata} />
					<MetadataTaxonomySection metadata={metadata} lockedFields={lockedFields} onToggleLock={toggleFieldLock} />
					<Suspense fallback={<Skeleton className="h-40" />}>
						<LazyRender>{() => <MetadataPeopleSection metadata={metadata} />}</LazyRender>
					</Suspense>
				</div>

				<div className="flex flex-col gap-6">
					<MetadataTechnicalSection metadata={metadata} />
					<MetadataArtworkSection
						metadata={metadata}
						lockedFields={lockedFields}
						onToggleLock={toggleFieldLock}
						onOpenPage={openArtworkPage}
						onRemoveImage={(imageId) => deleteImageMutation.mutateAsync(imageId)}
						isDeletingImage={deleteImageMutation.isPending}
					/>
				</div>
			</div>

			<Suspense fallback={<Skeleton className="h-64" />}>
				<LazyRender>{() => <MetadataMediaFilesSection metadataId={metadataId} />}</LazyRender>
			</Suspense>
		</div>
	);
}
