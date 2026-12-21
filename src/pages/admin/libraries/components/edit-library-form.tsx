import type { LibraryPathHealth, LibraryProviderPriority, SidecarFlavor, TrickplayStorageMode } from "@reelvault/sdk";
import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { Database, FolderTree, Image as ImageIcon, Layers, Save, ServerCog, Trash2, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";

import { useAdminMetadataProviders } from "@/client/hooks/use-admin-providers";
import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { iconUpdate } from "@/components/library-icon-catalog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { detach } from "@/lib/detach";
import { AdminDangerZone, AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

import type { PathField } from "./library-constants";
import { createPathField, libraryNamePlaceholder } from "./library-constants";
import { LibraryFormSummary } from "./library-form-summary";
import { EditLibraryIconField } from "./library-icon-picker";
import { LibraryImageField } from "./library-image-field";
import { LibraryPathsSection } from "./library-paths-section";
import { LibraryTypeSelector } from "./library-type-selector";
import { MetadataLanguageSelector } from "./metadata-language-selector";
import { SidecarFlavorSelector } from "./sidecar-flavor-selector";
import { SubtitleStorageSelector } from "./subtitle-storage-selector";
import { TrickplayAutoSelector } from "./trickplay-auto-selector";
import { TrickplayStorageSelector } from "./trickplay-storage-selector";

function pathSnapshot(list: readonly PathField[]) {
	return JSON.stringify(
		list.flatMap((path) =>
			path.value.trim() === ""
				? []
				: [
						{
							path: path.value.trim(),
							metadataStorageMode: path.metadataStorageMode ?? null,
							trickplayStorageMode: path.trickplayStorageMode ?? null,
							trickplayAutoOnRefresh: path.trickplayAutoOnRefresh ?? null,
							subtitleStorageMode: path.subtitleStorageMode ?? null,
						},
					],
		),
	);
}

function prioritySnapshot(list: readonly LibraryProviderPriority[]) {
	return JSON.stringify(
		toSorted(
			list.map((item) => ({ providerId: item.providerId, priority: item.priority, enabled: item.enabled })),
			(left, right) => left.providerId.localeCompare(right.providerId),
		),
	);
}

function libraryFormHasChanges(input: {
	library: LibraryWithRelations;
	name: string;
	type: LibraryWithRelations["type"];
	icon: string | null;
	sidecarFlavor: SidecarFlavor;
	metadataLanguage: string | null;
	trickplayStorageMode: TrickplayStorageMode | null;
	trickplayAutoOnRefresh: boolean | null;
	subtitleStorageMode: TrickplayStorageMode | null;
	paths: readonly PathField[];
	providerPriorities: readonly LibraryProviderPriority[];
}): boolean {
	const configuration = input.library.configuration;

	return (
		input.name.trim() !== input.library.name ||
		input.type !== input.library.type ||
		input.icon !== input.library.icon ||
		input.sidecarFlavor !== (configuration?.sidecarFlavor ?? "reelvault") ||
		input.metadataLanguage !== (configuration?.metadataLanguage ?? null) ||
		input.trickplayStorageMode !== (configuration?.trickplayStorageMode ?? null) ||
		input.trickplayAutoOnRefresh !== (configuration?.trickplayAutoOnRefresh ?? null) ||
		input.subtitleStorageMode !== (configuration?.subtitleStorageMode ?? null) ||
		pathSnapshot(input.paths) !==
			pathSnapshot(
				input.library.paths.map((p) =>
					createPathField(
						p.path,
						p.metadataStorageMode ?? undefined,
						p.trickplayStorageMode ?? undefined,
						p.trickplayAutoOnRefresh ?? undefined,
						p.subtitleStorageMode ?? undefined,
					),
				),
			) ||
		prioritySnapshot(input.providerPriorities) !== prioritySnapshot(input.library.providerPriorities ?? [])
	);
}

interface EditLibraryFormProps {
	library: LibraryWithRelations;
	onClose: () => void;
	pathHealthById?: ReadonlyMap<string, LibraryPathHealth>;
	invalidPathCount?: number;
}

export function EditLibraryForm({ library, onClose, pathHealthById, invalidPathCount = 0 }: EditLibraryFormProps) {
	const { updateLibrary, deleteLibrary, isUpdating: isSubmitting } = useAdminLibraries();
	const providerRowId = useId();

	const configuration = library.configuration;
	const [name, setName] = useState(library.name);
	const [type, setType] = useState<LibraryWithRelations["type"]>(library.type);
	const [icon, setIcon] = useState<string | null>(library.icon);
	const [sidecarFlavor, setSidecarFlavor] = useState<SidecarFlavor>(configuration?.sidecarFlavor ?? "reelvault");
	const [metadataLanguage, setMetadataLanguage] = useState<string | null>(configuration?.metadataLanguage ?? null);
	const [trickplayStorageMode, setTrickplayStorageMode] = useState<TrickplayStorageMode | null>(
		configuration?.trickplayStorageMode ?? null,
	);
	const [trickplayAutoOnRefresh, setTrickplayAutoOnRefresh] = useState<boolean | null>(configuration?.trickplayAutoOnRefresh ?? null);
	const [subtitleStorageMode, setSubtitleStorageMode] = useState<TrickplayStorageMode | null>(configuration?.subtitleStorageMode ?? null);
	const [paths, setPaths] = useState<PathField[]>(() =>
		library.paths.map((p) =>
			createPathField(
				p.path,
				p.metadataStorageMode ?? undefined,
				p.trickplayStorageMode ?? undefined,
				p.trickplayAutoOnRefresh ?? undefined,
				p.subtitleStorageMode ?? undefined,
			),
		),
	);
	const [providerPriorities, setProviderPriorities] = useState<LibraryProviderPriority[]>(() => library.providerPriorities ?? []);
	const [showValidation, setShowValidation] = useState(false);
	const [submitError, setSubmitError] = useState<string>();
	const { data: metadataProviders = [] } = useAdminMetadataProviders();
	const providers = metadataProviders.map((provider) => ({
		id: provider.id,
		name: provider.name,
		priority: provider.priority,
		enabled: provider.enabled,
	}));

	function upsertPriority(providerId: string, globalPriority: number, enabled: boolean, priority: number): void {
		setProviderPriorities((previous) => {
			const rest = previous.filter((item) => item.providerId !== providerId);

			return [...rest, { providerId, priority: priority || globalPriority, enabled }];
		});
	}

	const hasName = name.trim().length > 0;
	const hasPaths = paths.some((path) => path.value.trim().length > 0);

	const hasChanges = libraryFormHasChanges({
		library,
		name,
		type,
		icon,
		sidecarFlavor,
		metadataLanguage,
		trickplayStorageMode,
		trickplayAutoOnRefresh,
		subtitleStorageMode,
		paths,
		providerPriorities,
	});

	const submitChanges = () => {
		const validPaths = paths.flatMap(
			({
				value,
				metadataStorageMode,
				trickplayStorageMode: pathTrickplayMode,
				trickplayAutoOnRefresh: pathAuto,
				subtitleStorageMode: pathSubtitleMode,
			}) =>
				value.trim() !== ""
					? [
							{
								path: value.trim(),
								...(metadataStorageMode !== undefined && { metadataStorageMode }),
								...(pathTrickplayMode !== undefined && { trickplayStorageMode: pathTrickplayMode }),
								...(pathAuto !== undefined && { trickplayAutoOnRefresh: pathAuto }),
								...(pathSubtitleMode !== undefined && { subtitleStorageMode: pathSubtitleMode }),
							},
						]
					: [],
		);
		if (!name.trim() || validPaths.length === 0) return;

		setSubmitError(undefined);
		detach(async () => {
			try {
				await updateLibrary({
					id: library.id,
					data: {
						name: name.trim(),
						type,
						...iconUpdate(icon, library.icon),
						sidecarFlavor,
						metadataLanguage,
						trickplayStorageMode,
						trickplayAutoOnRefresh,
						subtitleStorageMode,
						paths: validPaths,
						...(providerPriorities.length > 0 && { providerPriorities }),
					},
				});
				onClose();
			} catch (error) {
				// The mutation already toasts; the form must show the reason
				// inline (e.g. 409 path_conflict) or it looks frozen on failure.
				setSubmitError(getSdkErrorMessage(error) ?? m.admin_libraries_update_failed());
			}
		});
	};

	const deleteAndClose = async () => {
		await deleteLibrary(library.id);
		onClose();
	};

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				setShowValidation(true);
				submitChanges();
			}}
			className="flex min-w-0 flex-col gap-5"
		>
			<div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
				<div className="flex min-w-0 flex-col gap-5">
					<AdminFormSection title={m.admin_libraries_form_identity_title()} icon={Layers}>
						<LibraryTypeSelector value={type} onChange={setType} />

						<div className="flex flex-col gap-1.5">
							<Label htmlFor="edit-lib-name">{m.admin_libraries_name_label()}</Label>
							<Input
								id="edit-lib-name"
								name="library-name"
								autoComplete="off"
								required
								aria-invalid={showValidation && !hasName}
								value={name}
								onBlur={() => setShowValidation(true)}
								onChange={(e) => {
									setName(e.target.value);
									setShowValidation(true);
								}}
								placeholder={libraryNamePlaceholder(type)}
							/>
							{showValidation && !hasName && <FieldError>{m.admin_libraries_form_name_required()}</FieldError>}
						</div>

						<div className="flex flex-col gap-1.5">
							<Label>{m.admin_libraries_icon_label()}</Label>
							<EditLibraryIconField libraryId={library.id} type={type} icon={icon} onIconChange={setIcon} />
							<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_libraries_icon_hint()}</p>
						</div>
					</AdminFormSection>

					<AdminFormSection title={m.admin_libraries_form_image_title()} icon={ImageIcon}>
						<LibraryImageField libraryId={library.id} name={name} imageId={library.imageId} />
					</AdminFormSection>

					<AdminFormSection
						title={m.admin_libraries_form_sources_title()}
						description={m.admin_libraries_form_sources_desc()}
						icon={FolderTree}
					>
						<LibraryPathsSection
							paths={paths}
							onChange={setPaths}
							idPrefix="edit"
							showValidation={showValidation}
							onTouch={() => setShowValidation(true)}
							pathHealthById={pathHealthById}
						/>
					</AdminFormSection>

					<AdminFormSection title={m.admin_libraries_form_metadata_title()} icon={Database}>
						<SidecarFlavorSelector value={sidecarFlavor} onChange={setSidecarFlavor} />
						<MetadataLanguageSelector value={metadataLanguage} onChange={setMetadataLanguage} />
						<TrickplayStorageSelector value={trickplayStorageMode} onChange={setTrickplayStorageMode} />
						<TrickplayAutoSelector value={trickplayAutoOnRefresh} onChange={setTrickplayAutoOnRefresh} />
						<SubtitleStorageSelector value={subtitleStorageMode} onChange={setSubtitleStorageMode} />
					</AdminFormSection>

					{providers.length > 0 && (
						<AdminFormSection
							title={m.admin_libraries_form_providers_title()}
							icon={ServerCog}
							actions={
								providerPriorities.length > 0 ? (
									<Button tone="muted" type="button" variant="ghost" size="sm" onClick={() => setProviderPriorities([])}>
										{m.admin_libraries_provider_overrides_reset()}
									</Button>
								) : undefined
							}
						>
							{providers.map((provider) => {
								const override = providerPriorities.find((item) => item.providerId === provider.id);
								const priority = override?.priority ?? provider.priority;
								const priorityId = `${providerRowId}-priority-${provider.id}`;

								return (
									<div key={provider.id} className="flex items-center justify-between gap-3">
										<Label htmlFor={priorityId} className="min-w-0 flex-1 truncate">
											{provider.name}
										</Label>
										<Input
											id={priorityId}
											type="number"
											min={1}
											max={10_000}
											value={priority}
											aria-label={m.admin_libraries_provider_priority_named({ name: provider.name })}
											onChange={(event) => {
												const nextPriority = Number(event.target.value);
												if (Number.isNaN(nextPriority)) return;
												upsertPriority(provider.id, provider.priority, override?.enabled ?? provider.enabled, nextPriority);
											}}
											className="w-20"
										/>
										<Switch
											id={`${providerRowId}-enabled-${provider.id}`}
											aria-label={m.admin_providers_toggle_named({ name: provider.name })}
											checked={override?.enabled ?? provider.enabled}
											onCheckedChange={(checked) => upsertPriority(provider.id, provider.priority, checked, priority)}
										/>
									</div>
								);
							})}
						</AdminFormSection>
					)}

					<AdminDangerZone title={m.admin_libraries_form_danger_title()} description={m.admin_libraries_form_danger_desc()}>
						<ConfirmAction
							trigger={
								<Button type="button" variant="destructive-outline" size="sm" className="gap-2">
									<Trash2 className="size-3.5" />
									{m.admin_libraries_delete_library()}
								</Button>
							}
							title={m.admin_libraries_delete_confirm({ name: library.name })}
							description={m.admin_libraries_detach_warning()}
							confirmLabel={m.admin_libraries_delete_library()}
							onConfirm={deleteAndClose}
						/>
					</AdminDangerZone>
				</div>

				<aside className="min-w-0 self-start lg:sticky lg:top-4">
					<LibraryFormSummary name={name} type={type} paths={paths} invalidPathCount={invalidPathCount} />
				</aside>
			</div>

			{submitError && (
				<Alert variant="destructive">
					<TriangleAlert />
					<AlertDescription>{submitError}</AlertDescription>
				</Alert>
			)}

			<AdminStickyActions>
				<Button type="button" variant="outline" size="default" onClick={onClose}>
					{m.common_cancel()}
				</Button>
				<AsyncButton
					type="submit"
					size="default"
					isPending={isSubmitting}
					pendingLabel={m.common_saving_changes()}
					disabled={!(hasName && hasPaths && hasChanges)}
					className="gap-2 font-medium"
				>
					<Save className="size-4" />
					<span>{m.common_save_changes()}</span>
				</AsyncButton>
			</AdminStickyActions>
		</form>
	);
}
