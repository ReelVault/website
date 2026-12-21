import type { SidecarFlavor, TrickplayStorageMode } from "@reelvault/sdk";
import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { useForm } from "@tanstack/react-form";
import { Database, FolderPlus, FolderTree, Image as ImageIcon, Layers, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { FormValidationHint } from "@/components/form-validation-hint";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNativeValidationHint } from "@/hooks/use-native-validation-hint";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import type { PathField } from "./library-constants";
import { createPathField, libraryNamePlaceholder } from "./library-constants";
import { LibraryFormSummary } from "./library-form-summary";
import { type StagedLibraryIcon, StagedLibraryIconField } from "./library-icon-picker";
import { type StagedLibraryImage, StagedLibraryImageField } from "./library-image-field";
import { LibraryPathsSection } from "./library-paths-section";
import { LibraryTypeSelector } from "./library-type-selector";
import { MetadataLanguageSelector } from "./metadata-language-selector";
import { SidecarFlavorSelector } from "./sidecar-flavor-selector";
import { SubtitleStorageSelector } from "./subtitle-storage-selector";
import { TrickplayAutoSelector } from "./trickplay-auto-selector";
import { TrickplayStorageSelector } from "./trickplay-storage-selector";

interface CreateLibraryFormProps {
	onClose: () => void;
}

/** The route supplies the shared page header; the form only owns fields and actions. */
export function CreateLibraryForm({ onClose }: CreateLibraryFormProps) {
	const { createLibrary, isCreating, uploadLibraryImage, isUploadingLibraryImage, uploadLibraryIcon, isUploadingLibraryIcon } =
		useAdminLibraries();
	const isSubmitting = isCreating || isUploadingLibraryImage || isUploadingLibraryIcon;
	const [submitError, setSubmitError] = useState<string>();
	const [showValidation, setShowValidation] = useState(false);
	const { hint, formProps } = useNativeValidationHint();

	const form = useForm({
		defaultValues: {
			name: "",
			type: "movies" as LibraryWithRelations["type"],
			icon: null as string | null,
			sidecarFlavor: "reelvault" as SidecarFlavor,
			metadataLanguage: null as string | null,
			trickplayStorageMode: null as TrickplayStorageMode | null,
			trickplayAutoOnRefresh: null as boolean | null,
			subtitleStorageMode: null as TrickplayStorageMode | null,
			image: null as StagedLibraryImage | null,
			stagedIcon: null as StagedLibraryIcon | null,
			paths: [createPathField()] as PathField[],
		},
		onSubmit: async ({ value }) => {
			const validPaths = value.paths.flatMap(
				({ value: pathValue, metadataStorageMode, trickplayStorageMode, trickplayAutoOnRefresh, subtitleStorageMode }) =>
					pathValue.trim() !== ""
						? [
								{
									path: pathValue.trim(),
									...(metadataStorageMode !== undefined && { metadataStorageMode }),
									...(trickplayStorageMode !== undefined && { trickplayStorageMode }),
									...(trickplayAutoOnRefresh !== undefined && { trickplayAutoOnRefresh }),
									...(subtitleStorageMode !== undefined && { subtitleStorageMode }),
								},
							]
						: [],
			);
			if (!value.name.trim() || validPaths.length === 0) {
				setShowValidation(true);
				return;
			}

			setSubmitError(undefined);
			let libraryId: string;
			try {
				const created = await createLibrary({
					name: value.name.trim(),
					type: value.type,
					icon: value.icon,
					sidecarFlavor: value.sidecarFlavor,
					metadataLanguage: value.metadataLanguage,
					trickplayStorageMode: value.trickplayStorageMode,
					trickplayAutoOnRefresh: value.trickplayAutoOnRefresh,
					subtitleStorageMode: value.subtitleStorageMode,
					paths: validPaths,
				});
				libraryId = created.id;
			} catch (error) {
				// The mutation already toasts; the form must show the reason
				// inline (e.g. 409 path_conflict) or it looks frozen on failure.
				setSubmitError(getSdkErrorMessage(error) ?? m.admin_libraries_create_failed());
				return;
			}

			// The library exists now, so the staged image can be uploaded. Its mutation
			// already toasts a failure; the library is saved either way, so the form closes.
			if (value.image) {
				try {
					await uploadLibraryImage({ libraryId, file: value.image.file });
				} catch {
					// Reported by the upload mutation's toast; the library is saved, so the form still closes.
				}
			}
			if (value.stagedIcon) {
				try {
					await uploadLibraryIcon({ libraryId, file: value.stagedIcon.file });
				} catch {
					// Reported by the upload mutation's toast; the library is saved, so the form still closes.
				}
			}
			onClose();
		},
	});

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				setShowValidation(true);
				detach(form.handleSubmit());
			}}
			{...formProps}
			className="flex min-w-0 flex-col gap-5"
		>
			<FormValidationHint hint={hint} />
			<div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
				<div className="flex min-w-0 flex-col gap-5">
					<AdminFormSection title={m.admin_libraries_form_identity_title()} icon={Layers}>
						<form.Field name="type">
							{(field) => <LibraryTypeSelector value={field.state.value} onChange={(next) => field.handleChange(next)} />}
						</form.Field>

						<form.Field name="name">
							{(field) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="create-lib-name">{m.admin_libraries_name_label()}</Label>
									<Input
										id="create-lib-name"
										name="library-name"
										autoComplete="off"
										required
										aria-invalid={showValidation && field.state.value.trim() === ""}
										value={field.state.value}
										onBlur={() => setShowValidation(true)}
										onChange={(e) => field.handleChange(e.target.value)}
										placeholder={libraryNamePlaceholder(field.form.state.values.type)}
									/>
									{showValidation && field.state.value.trim() === "" && <FieldError>{m.admin_libraries_form_name_required()}</FieldError>}
								</div>
							)}
						</form.Field>

						<form.Subscribe selector={(state) => state.values.type}>
							{(type) => (
								<form.Field name="icon">
									{(iconField) => (
										<div className="flex flex-col gap-1.5">
											<Label>{m.admin_libraries_icon_label()}</Label>
											<form.Field name="stagedIcon">
												{(stagedField) => (
													<StagedLibraryIconField
														type={type}
														icon={iconField.state.value}
														staged={stagedField.state.value}
														disabled={isSubmitting}
														onIconChange={(next) => iconField.handleChange(next)}
														onStagedChange={(next) => stagedField.handleChange(next)}
													/>
												)}
											</form.Field>
											<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_libraries_icon_hint()}</p>
										</div>
									)}
								</form.Field>
							)}
						</form.Subscribe>
					</AdminFormSection>

					<AdminFormSection title={m.admin_libraries_form_image_title()} icon={ImageIcon}>
						<form.Subscribe selector={(state) => state.values.name}>
							{(libraryName) => (
								<form.Field name="image">
									{(field) => (
										<StagedLibraryImageField
											name={libraryName}
											value={field.state.value}
											onChange={(next) => field.handleChange(next)}
											disabled={isSubmitting}
										/>
									)}
								</form.Field>
							)}
						</form.Subscribe>
					</AdminFormSection>

					<AdminFormSection
						title={m.admin_libraries_form_sources_title()}
						description={m.admin_libraries_form_sources_desc()}
						icon={FolderTree}
					>
						<form.Field name="paths">
							{(field) => (
								<LibraryPathsSection
									paths={field.state.value}
									onChange={field.handleChange}
									idPrefix="create"
									showValidation={showValidation}
									onTouch={() => setShowValidation(true)}
								/>
							)}
						</form.Field>
					</AdminFormSection>

					<AdminFormSection title={m.admin_libraries_form_metadata_title()} icon={Database}>
						<form.Field name="sidecarFlavor">
							{(field) => <SidecarFlavorSelector value={field.state.value} onChange={(next) => field.handleChange(next)} />}
						</form.Field>
						<form.Field name="metadataLanguage">
							{(field) => <MetadataLanguageSelector value={field.state.value} onChange={(next) => field.handleChange(next)} />}
						</form.Field>
						<form.Field name="trickplayStorageMode">
							{(field) => <TrickplayStorageSelector value={field.state.value} onChange={(next) => field.handleChange(next)} />}
						</form.Field>
						<form.Field name="trickplayAutoOnRefresh">
							{(field) => <TrickplayAutoSelector value={field.state.value} onChange={(next) => field.handleChange(next)} />}
						</form.Field>
						<form.Field name="subtitleStorageMode">
							{(field) => <SubtitleStorageSelector value={field.state.value} onChange={(next) => field.handleChange(next)} />}
						</form.Field>
					</AdminFormSection>
				</div>

				<aside className="min-w-0 self-start lg:sticky lg:top-4">
					<form.Subscribe selector={(state) => ({ name: state.values.name, type: state.values.type, paths: state.values.paths })}>
						{(values) => <LibraryFormSummary name={values.name} type={values.type} paths={values.paths} />}
					</form.Subscribe>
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
				<form.Subscribe selector={(state) => !state.values.name.trim() || state.values.paths.every((path) => !path.value.trim())}>
					{(submitDisabled) => (
						<AsyncButton
							type="submit"
							size="default"
							isPending={isSubmitting}
							pendingLabel={m.admin_libraries_creating()}
							disabled={submitDisabled}
							className="gap-2 font-medium"
						>
							<FolderPlus className="size-4" />
							<span>{m.admin_libraries_create_library()}</span>
						</AsyncButton>
					)}
				</form.Subscribe>
			</AdminStickyActions>
		</form>
	);
}
