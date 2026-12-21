import type { MetadataImageOption } from "@reelvault/sdk";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { Check, ImageOff, RectangleHorizontal, RectangleVertical, Upload, X } from "lucide-react";
import { type ChangeEvent, type ReactNode, useRef, useState } from "react";

import { useAdminMetadataEditor, useMetadataArtwork } from "@/client/hooks/use-admin-metadata-editor";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Image } from "@/components/ui/image";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { detach } from "@/lib/detach";
import { AdminEditorLoadingFrame, AdminEditorPage, AdminSection, AdminStickyActions, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import type { ArtworkPageType } from "@/types/search-params";
import { getMetadataBackdrop, getMetadataPoster } from "@/utils/metadata-utils";
import { toast } from "@/utils/toast-facade";

import type { ArtworkImageData } from "./_components/metadata-artwork-slot";
import type { MetadataEditorRow } from "./_components/types";

const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5] as const;
type ArtworkType = MetadataImageOption["type"];

/** Choices made in the gallery that are not saved yet, at most one per type. */
type PendingArtwork = Partial<Record<ArtworkType, MetadataImageOption>>;

// Posters stay small and dense (up to 8 columns); backdrops are 16:9 and get fewer, wider columns.
const GRID_CLASS: Record<ArtworkType, string> = {
	poster: "grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8",
	backdrop: "grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4",
	logo: "grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-8",
};

/** Full-page artwork picker: provider options and uploads for both slots. Provider choices are staged until saved. */
export default function MetadataArtworkPage() {
	const { id: metadataId } = useParams({ from: "/admin/metadata/$id_/artwork" });
	const { type: initialType } = useSearch({ from: "/admin/metadata/$id_/artwork" });
	const navigate = useNavigate();
	const { metadataQuery } = useAdminMetadataEditor(metadataId, () => detach(() => navigate({ to: "/admin/metadata", replace: true })));

	if (metadataQuery.isLoading) {
		return (
			<AdminEditorLoadingFrame
				backTo="/admin/metadata/$id"
				backParams={{ id: metadataId }}
				backLabel={m.common_back()}
				title={m.admin_metadata_artwork_page_title()}
				label={m.admin_metadata_select_poster()}
			/>
		);
	}
	if (!metadataQuery.data) {
		return <EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(metadataQuery.refetch())} />;
	}

	return (
		<div className="flex flex-col gap-6">
			{metadataQuery.isError && (
				<EditorMessage message={m.admin_metadata_failed_to_fetch()} onRetry={() => detach(metadataQuery.refetch())} />
			)}
			<MetadataArtworkEditor
				key={metadataId}
				metadataId={metadataId}
				metadata={metadataQuery.data}
				initialType={initialType}
				onDone={() => detach(() => navigate({ to: "/admin/metadata/$id", params: { id: metadataId } }))}
			/>
		</div>
	);
}

function MetadataArtworkEditor({
	metadataId,
	metadata,
	initialType,
	onDone,
}: {
	metadataId: string;
	metadata: MetadataEditorRow;
	initialType: ArtworkPageType | undefined;
	onDone: () => void;
}) {
	const [selectedType, setSelectedType] = useState<ArtworkPageType>(initialType ?? "poster");
	const [pending, setPending] = useState<PendingArtwork>({});
	// Uploads apply immediately and return to the title page; a staged choice is lost on that return.
	const poster = useMetadataArtwork(metadataId, "poster", true, onDone);
	const backdrop = useMetadataArtwork(metadataId, "backdrop", true, onDone);
	const artwork = selectedType === "poster" ? poster : backdrop;
	const hasPending = pending.poster !== undefined || pending.backdrop !== undefined;
	const isSaving = poster.selectMutation.isPending || backdrop.selectMutation.isPending;
	const { leaveRequested, answerLeave } = useUnsavedChangesGuard(hasPending);

	const stage = (option: MetadataImageOption) => setPending((current) => ({ ...current, [option.type]: option }));
	const resetPending = (type: ArtworkType) => setPending((current) => withoutTypes(current, [type]));
	const discard = () => setPending({});

	const saveChanges = async () => {
		const jobs: Array<{ type: ArtworkType; save: Promise<unknown> }> = [];
		if (pending.poster) jobs.push({ type: "poster", save: poster.selectMutation.mutateAsync(pending.poster) });
		if (pending.backdrop) jobs.push({ type: "backdrop", save: backdrop.selectMutation.mutateAsync(pending.backdrop) });
		if (jobs.length === 0) return;

		// A failed save shows its error toast from the hook and stays pending; the other type still applies.
		const results = await Promise.allSettled(jobs.map((job) => job.save));
		const savedTypes = jobs.flatMap((job, index) => (results[index]?.status === "fulfilled" ? [job.type] : []));
		if (savedTypes.length === 0) return;

		toast.success(m.toast_artwork_selected_downloaded());
		setPending((current) => withoutTypes(current, savedTypes));
	};

	return (
		<AdminEditorPage
			backTo="/admin/metadata/$id"
			backParams={{ id: metadataId }}
			backLabel={m.common_back()}
			title={m.admin_metadata_artwork_page_title()}
		>
			<ArtworkPreviewStrip
				metadata={metadata}
				pending={pending}
				selectedType={selectedType}
				onSelectType={(type) => {
					// The page only has poster/backdrop tabs; the strip never emits anything else today.
					if (type === "poster" || type === "backdrop") setSelectedType(type);
				}}
				onResetPending={resetPending}
			/>
			<Tabs value={selectedType} onValueChange={(value: string) => setSelectedType(value === "backdrop" ? "backdrop" : "poster")}>
				<TabsList variant="boxed" size="lg" aria-label={m.admin_metadata_artwork_type_switch()} className="w-full">
					<TabsTrigger value="poster" size="comfortable">
						<RectangleVertical className="size-4" />
						<span>{m.admin_metadata_artwork_type_posters()}</span>
						<ArtworkCountBadge optionsQuery={poster.optionsQuery} type="poster" />
					</TabsTrigger>
					<TabsTrigger value="backdrop" size="comfortable">
						<RectangleHorizontal className="size-4" />
						<span>{m.admin_metadata_artwork_type_backdrops()}</span>
						<ArtworkCountBadge optionsQuery={backdrop.optionsQuery} type="backdrop" />
					</TabsTrigger>
				</TabsList>
			</Tabs>
			<AdminSection title={selectedType === "poster" ? m.admin_metadata_select_poster() : m.admin_metadata_select_panoramic_backdrop()}>
				<ArtworkGallery
					type={selectedType}
					optionsQuery={artwork.optionsQuery}
					uploadMutation={artwork.uploadMutation}
					isSaving={isSaving}
					stagedOption={pending[selectedType]}
					onStage={stage}
				/>
			</AdminSection>
			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onDone}>
					{m.common_close()}
				</Button>
				<Button type="button" variant="outline" disabled={!hasPending || isSaving} onClick={discard}>
					{m.admin_metadata_artwork_discard()}
				</Button>
				<AsyncButton
					type="button"
					isPending={isSaving}
					pendingLabel={m.common_saving()}
					disabled={!hasPending}
					onClick={() => detach(saveChanges)}
				>
					{m.common_save_changes()}
				</AsyncButton>
			</AdminStickyActions>
			<UnsavedChangesDialog open={leaveRequested} onAnswer={answerLeave} description={m.admin_metadata_artwork_leave_description()} />
		</AdminEditorPage>
	);
}

function withoutTypes(pending: PendingArtwork, types: ArtworkType[]): PendingArtwork {
	return {
		poster: types.includes("poster") ? undefined : pending.poster,
		backdrop: types.includes("backdrop") ? undefined : pending.backdrop,
	};
}

type ArtworkHook = ReturnType<typeof useMetadataArtwork>;

/** Count of provider options of one type; renders nothing until the options have loaded. */
function ArtworkCountBadge({ optionsQuery, type }: { optionsQuery: ArtworkHook["optionsQuery"]; type: ArtworkType }) {
	if (optionsQuery.data === undefined) return null;

	return (
		<Badge variant="secondary" size="sm">
			{optionsQuery.data.filter((option) => option.type === type).length}
		</Badge>
	);
}

/** Both saved artwork slots with any pending choice shown in place of the saved image. Clicking a tile opens its tab. */
function ArtworkPreviewStrip({
	metadata,
	pending,
	selectedType,
	onSelectType,
	onResetPending,
}: {
	metadata: MetadataEditorRow;
	pending: PendingArtwork;
	selectedType: ArtworkType;
	onSelectType: (type: ArtworkType) => void;
	onResetPending: (type: ArtworkType) => void;
}) {
	return (
		<div className="flex flex-wrap items-end gap-5">
			<ArtworkPreviewTile
				type="poster"
				saved={getMetadataPoster(metadata)}
				pending={pending.poster}
				isActive={selectedType === "poster"}
				onSelect={() => onSelectType("poster")}
				onReset={() => onResetPending("poster")}
			/>
			<ArtworkPreviewTile
				type="backdrop"
				saved={getMetadataBackdrop(metadata)}
				pending={pending.backdrop}
				isActive={selectedType === "backdrop"}
				onSelect={() => onSelectType("backdrop")}
				onReset={() => onResetPending("backdrop")}
			/>
		</div>
	);
}

function ArtworkPreviewTile({
	type,
	saved,
	pending,
	isActive,
	onSelect,
	onReset,
}: {
	type: ArtworkType;
	saved: ArtworkImageData | null | undefined;
	pending: MetadataImageOption | undefined;
	isActive: boolean;
	onSelect: () => void;
	onReset: () => void;
}) {
	const isPoster = type === "poster";
	const label = isPoster ? m.admin_metadata_artwork_preview_poster() : m.admin_metadata_artwork_preview_background();
	const savedLabel = isPoster ? m.admin_metadata_artwork_current_poster() : m.admin_metadata_artwork_current_background();

	return (
		<div className={cn("flex flex-col gap-2", isPoster ? "w-28 sm:w-36" : "w-full max-w-sm sm:w-80")}>
			<button
				type="button"
				onClick={onSelect}
				aria-label={label}
				className={cn(
					"bg-muted/40 relative w-full cursor-pointer overflow-hidden rounded-xl border transition-[border-color,box-shadow]",
					isPoster ? "aspect-2/3" : "aspect-video",
					isActive ? "border-primary ring-primary/30 ring-2" : "border-border/80 hover:border-primary/60",
				)}
			>
				<ArtworkPreviewImage type={type} saved={saved} pending={pending} label={label} />
			</button>
			<div className="flex min-h-7 flex-wrap items-center justify-between gap-x-2 gap-y-1">
				<span className="text-foreground text-sm font-semibold">{label}</span>
				{pending ? (
					<span className="flex items-center gap-1">
						<Badge variant="warning" size="sm">
							{m.admin_metadata_artwork_not_saved()}
						</Badge>
						<Button type="button" variant="ghost" size="sm" onClick={onReset}>
							<X className="size-3.5" />
							<span>{m.admin_metadata_artwork_reset_pending()}</span>
						</Button>
					</span>
				) : (
					<span className="text-muted-foreground text-xs">{saved ? savedLabel : m.admin_metadata_artwork_none_saved()}</span>
				)}
			</div>
		</div>
	);
}

function ArtworkPreviewImage({
	type,
	saved,
	pending,
	label,
}: {
	type: ArtworkType;
	saved: ArtworkImageData | null | undefined;
	pending: MetadataImageOption | undefined;
	label: string;
}) {
	const isPoster = type === "poster";

	if (pending) {
		return (
			<Image
				src={pending.url}
				alt=""
				width={isPoster ? 240 : 480}
				height={isPoster ? 360 : 270}
				unoptimized
				className="h-full w-full object-cover"
			/>
		);
	}

	if (saved) {
		return (
			<ApiImage
				fileId={saved.id}
				cacheKey={saved.updatedAt}
				alt={label}
				width={isPoster ? 240 : 480}
				aspectRatio={isPoster ? 2 / 3 : 16 / 9}
				sizes={isPoster ? "144px" : "320px"}
				className="h-full w-full object-cover"
			/>
		);
	}

	return (
		<div className="flex h-full w-full items-center justify-center">
			<ImageOff className="text-muted-foreground size-6" />
		</div>
	);
}

function isSameOption(a: MetadataImageOption | undefined, b: MetadataImageOption) {
	return a !== undefined && a.providerId === b.providerId && a.url === b.url;
}

function ArtworkGallery({
	type,
	optionsQuery,
	uploadMutation,
	isSaving,
	stagedOption,
	onStage,
}: {
	type: ArtworkType;
	optionsQuery: ArtworkHook["optionsQuery"];
	uploadMutation: ArtworkHook["uploadMutation"];
	isSaving: boolean;
	stagedOption: MetadataImageOption | undefined;
	onStage: (option: MetadataImageOption) => void;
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
			<div className={cn("grid", GRID_CLASS[type])}>
				{SKELETON_SLOTS.map((index) => (
					<Skeleton key={`${type}-skeleton-${index}`} className={cn("w-full", isPoster ? "aspect-2/3" : "aspect-video")} />
				))}
			</div>
		);
	} else if (optionsQuery.isError && optionsQuery.data === undefined) {
		galleryContent = <AppErrorState error={optionsQuery.error} onRetry={() => detach(optionsQuery.refetch())} />;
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
			<div className={cn("grid", GRID_CLASS[type])}>
				{options.map((option) => {
					const isStaged = isSameOption(stagedOption, option);

					return (
						<button
							type="button"
							key={`${option.providerId}-${option.type}-${option.url}`}
							disabled={isSaving || uploadMutation.isPending}
							aria-pressed={isStaged}
							onClick={() => onStage(option)}
							className={cn(
								"group border-border/80 bg-muted/20 hover:border-primary relative flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-[border-color,background-color,color,box-shadow] hover:shadow-xs disabled:opacity-60",
								isStaged && "border-primary ring-primary ring-2",
							)}
							title={m.admin_metadata_choose_from({ provider: option.providerName + (option.language ? ` · ${option.language}` : "") })}
						>
							<div className={cn("bg-muted/40 relative w-full overflow-hidden", isPoster ? "aspect-2/3" : "aspect-video")}>
								<Image
									src={option.url}
									alt=""
									width={isPoster ? 160 : 320}
									height={isPoster ? 240 : 180}
									unoptimized
									zoom
									className="h-full w-full object-cover"
									loading="lazy"
								/>
								<div className="absolute inset-0 bg-linear-to-t from-black/80 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100" />
								<div className="absolute inset-x-0 bottom-0 p-2.5 opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100">
									<span className="block truncate text-xs font-semibold text-white">{option.providerName}</span>
									{option.language && (
										<span className="font-mono text-xs text-white/80">
											{m.admin_metadata_language_label({ language: option.language })}
										</span>
									)}
								</div>
							</div>
							{isStaged && (
								<span className="bg-primary text-primary-foreground absolute top-2 right-2 flex size-6 items-center justify-center rounded-full shadow-sm">
									<Check className="size-3.5" />
								</span>
							)}
						</button>
					);
				})}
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
						disabled={isSaving}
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
