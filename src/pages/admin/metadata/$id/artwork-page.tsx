import type { MetadataImageOption } from "@reelvault/sdk";
import { useNavigate, useParams } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, ImageIcon, ImageOff, Upload } from "lucide-react";
import { type ChangeEvent, type ReactNode, useRef } from "react";
import { useAdminMetadataEditor, useMetadataArtwork } from "@/client/hooks/use-admin-metadata-editor";
import { AppEmptyState, AppLoadingState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Image } from "@/components/ui/image";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminSection, AdminStickyActions, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5] as const;
type ArtworkType = MetadataImageOption["type"];

/** Full-page artwork picker: provider options and uploads for both slots, applied without a modal. */
export default function MetadataArtworkPage() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id_/artwork" });
	const navigate = useNavigate();
	const { metadataQuery } = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));

	if (metadataQuery.isLoading) return <AppLoadingState label={m.admin_metadata_select_poster()} className="min-h-screen" />;
	if (metadataQuery.isError || !metadataQuery.data) return <EditorMessage message={m.admin_metadata_failed_to_fetch()} />;

	return (
		<MetadataArtworkEditor
			key={metadataId}
			metadataId={metadataId}
			onDone={() => detach(() => navigate({ to: "/admin/metadata/$id", params: { id: metadataId } }))}
		/>
	);
}

function MetadataArtworkEditor({ metadataId, onDone }: { metadataId: string; onDone: () => void }) {
	const poster = useMetadataArtwork(metadataId, "poster", true, onDone);
	const backdrop = useMetadataArtwork(metadataId, "backdrop", true, onDone);

	return (
		<AdminEditorPage
			backTo="/admin/metadata/$id"
			backParams={{ id: metadataId }}
			backLabel={m.common_back()}
			icon={ImageIcon}
			eyebrow={m.admin_media_catalog()}
			title={m.admin_metadata_artwork_page_title()}
			description={m.admin_metadata_artwork_dialog_desc()}
		>
			<AdminSection title={m.admin_metadata_select_poster()} description={m.admin_metadata_poster_description()}>
				<ArtworkGallery
					type="poster"
					optionsQuery={poster.optionsQuery}
					selectMutation={poster.selectMutation}
					uploadMutation={poster.uploadMutation}
				/>
			</AdminSection>
			<AdminSection title={m.admin_metadata_select_panoramic_backdrop()} description={m.admin_metadata_banner_artwork_description()}>
				<ArtworkGallery
					type="backdrop"
					optionsQuery={backdrop.optionsQuery}
					selectMutation={backdrop.selectMutation}
					uploadMutation={backdrop.uploadMutation}
				/>
			</AdminSection>
			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onDone}>
					{m.common_close()}
				</Button>
			</AdminStickyActions>
		</AdminEditorPage>
	);
}

type ArtworkHook = ReturnType<typeof useMetadataArtwork>;

function ArtworkGallery({
	type,
	optionsQuery,
	selectMutation,
	uploadMutation,
}: {
	type: ArtworkType;
	optionsQuery: ArtworkHook["optionsQuery"];
	selectMutation: ArtworkHook["selectMutation"];
	uploadMutation: ArtworkHook["uploadMutation"];
}) {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const isPoster = type === "poster";
	const options = (optionsQuery.data ?? []).filter((option) => option.type === type);

	const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		if (!file.type.startsWith("image/")) {
			toast.error(m.admin_metadata_select_artwork_file());

			return;
		}

		if (file.size > 10 * 1024 * 1024) {
			toast.error(m.admin_metadata_artwork_max_size());

			return;
		}

		uploadMutation.mutate({ type, file });
	};

	let galleryContent: ReactNode;
	if (optionsQuery.isLoading) {
		galleryContent = (
			<div
				className={cn("grid gap-3", isPoster ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3")}
			>
				{SKELETON_SLOTS.map((index) => (
					<Skeleton key={`${type}-skeleton-${index}`} className={cn("w-full", isPoster ? "aspect-2/3" : "aspect-video")} />
				))}
			</div>
		);
	} else if (options.length === 0) {
		galleryContent = (
			<AppEmptyState
				icon={ImageOff}
				title={m.admin_metadata_no_available_artwork()}
				description={m.admin_metadata_no_artwork_suggestions()}
				className="min-h-48 border-0"
			/>
		);
	} else {
		galleryContent = (
			<div
				className={cn("grid gap-3.5", isPoster ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3")}
			>
				{options.map((option) => (
					<button
						type="button"
						key={`${option.providerId}-${option.type}-${option.url}`}
						disabled={selectMutation.isPending || uploadMutation.isPending}
						onClick={() => selectMutation.mutate(option)}
						className="group border-border/80 bg-muted/20 hover:border-primary relative flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-[border-color,background-color,color,box-shadow] hover:shadow-xs disabled:opacity-60"
						title={m.admin_metadata_choose_from({ provider: option.providerName + (option.language ? ` · ${option.language}` : "") })}
					>
						<div className={cn("bg-muted/40 relative w-full overflow-hidden", isPoster ? "aspect-2/3" : "aspect-video")}>
							<Image
								src={option.url}
								alt=""
								width={isPoster ? 220 : 360}
								height={isPoster ? 330 : 200}
								unoptimized
								zoom
								className="h-full w-full object-cover"
								loading="lazy"
							/>
							<div className="absolute inset-0 bg-linear-to-t from-black/80 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
							<div className="absolute inset-x-0 bottom-0 p-2.5 opacity-0 transition-opacity group-hover:opacity-100">
								<span className="block truncate text-xs font-semibold text-white">{option.providerName}</span>
								{option.language && (
									<span className="font-mono text-xs text-white/80">{m.admin_metadata_language_label({ language: option.language })}</span>
								)}
							</div>
						</div>
						{selectMutation.isSuccess && selectMutation.variables.url === option.url && (
							<span className="bg-primary text-primary-foreground absolute top-2 right-2 flex size-6 items-center justify-center rounded-full shadow-sm">
								<Check className="size-3.5" />
							</span>
						)}
					</button>
				))}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-4">
			<Card variant="muted" padding="compact" orientation="horizontal" className="flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<input
						ref={fileInputRef}
						id={`upload-${type}`}
						name={`upload-${type}`}
						type="file"
						accept="image/*"
						aria-label={isPoster ? m.admin_metadata_upload_poster() : m.admin_metadata_upload_backdrop()}
						className="sr-only"
						onChange={handleFileChange}
					/>
					<AsyncButton
						type="button"
						variant="outline"
						size="default"
						isPending={uploadMutation.isPending}
						pendingLabel={m.admin_metadata_uploading()}
						disabled={selectMutation.isPending}
						onClick={() => fileInputRef.current?.click()}
						className="gap-2 shadow-xs"
					>
						<Upload className="size-4" />
						<span>{m.admin_metadata_upload_from_device()}</span>
					</AsyncButton>
					<p className="text-muted-foreground text-xs">{m.admin_metadata_upload_formats()}</p>
				</div>
				{options.length > 0 && (
					<Badge variant="secondary" size="sm">
						{m.admin_metadata_available_artwork({ count: options.length })}
					</Badge>
				)}
			</Card>
			{galleryContent}
		</div>
	);
}
