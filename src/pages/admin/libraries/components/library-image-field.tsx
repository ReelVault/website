import { Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AsyncButton } from "@/components/async-button";
import { LibraryImage } from "@/components/library-image";
import { FieldError } from "@/components/ui/field";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { libraryImageFileError } from "./library-image-file";
import { readAsDataUrl } from "./read-as-data-url";

/** A picked image that waits in the create form until the library exists. */
export interface StagedLibraryImage {
	file: File;
	previewUrl: string;
}

interface LibraryImagePickerProps {
	name: string;
	imageId?: string | null;
	/** Preview of a staged image; replaces the stored image when set. */
	previewUrl?: string;
	isUploading: boolean;
	isRemoving: boolean;
	disabled?: boolean;
	onPickFile: (file: File) => void;
	/** Omitted when there is no image to remove. */
	onRemove?: () => void;
}

/** Shared picker: shows the image or the initials, with upload, replace and remove actions. */
function LibraryImagePicker({
	name,
	imageId,
	previewUrl,
	isUploading,
	isRemoving,
	disabled = false,
	onPickFile,
	onRemove,
}: LibraryImagePickerProps) {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [fileError, setFileError] = useState<"type" | "size" | null>(null);
	const hasImage = previewUrl !== undefined || Boolean(imageId);

	const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		const error = libraryImageFileError(file);
		setFileError(error);
		if (error === null) onPickFile(file);
	};

	return (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
			{previewUrl ? (
				<img src={previewUrl} alt="" className="border-border size-20 shrink-0 rounded-2xl border object-cover" />
			) : (
				<LibraryImage name={name} imageId={imageId} className="size-20 rounded-2xl text-2xl" width={160} />
			)}

			<div className="flex min-w-0 flex-col gap-2">
				<div className="flex flex-wrap gap-2">
					<input
						ref={fileInputRef}
						type="file"
						accept="image/*"
						aria-label={hasImage ? m.admin_libraries_image_replace() : m.admin_libraries_image_upload()}
						className="sr-only"
						onChange={handleFileChange}
					/>
					<AsyncButton
						type="button"
						variant="outline"
						size="sm"
						isPending={isUploading}
						pendingLabel={m.admin_libraries_image_uploading()}
						disabled={isRemoving || disabled}
						onClick={() => fileInputRef.current?.click()}
						className="gap-2"
					>
						<Upload className="size-3.5" aria-hidden="true" />
						{hasImage ? m.admin_libraries_image_replace() : m.admin_libraries_image_upload()}
					</AsyncButton>

					{hasImage && onRemove && (
						<AsyncButton
							type="button"
							variant="ghost"
							size="sm"
							isPending={isRemoving}
							pendingLabel={m.admin_libraries_image_removing()}
							disabled={isUploading || disabled}
							onClick={onRemove}
							className="text-destructive gap-2"
						>
							<Trash2 className="size-3.5" aria-hidden="true" />
							{m.admin_libraries_image_remove()}
						</AsyncButton>
					)}
				</div>

				<p className="text-muted-foreground text-xs">{m.admin_libraries_image_hint()}</p>
				{fileError && (
					<FieldError>{fileError === "type" ? m.admin_libraries_image_error_type() : m.admin_libraries_image_error_size()}</FieldError>
				)}
			</div>
		</div>
	);
}

interface LibraryImageFieldProps {
	libraryId: string;
	name: string;
	imageId?: string | null;
}

/** Edit mode: the library exists, so a picked image uploads at once. */
export function LibraryImageField({ libraryId, name, imageId }: LibraryImageFieldProps) {
	const { uploadLibraryImage, removeLibraryImage, isUploadingLibraryImage, isRemovingLibraryImage } = useAdminLibraries();

	return (
		<LibraryImagePicker
			name={name}
			imageId={imageId}
			isUploading={isUploadingLibraryImage}
			isRemoving={isRemovingLibraryImage}
			onPickFile={(file) => detach(uploadLibraryImage({ libraryId, file }))}
			onRemove={imageId ? () => detach(removeLibraryImage(libraryId)) : undefined}
		/>
	);
}

interface StagedLibraryImageFieldProps {
	name: string;
	value: StagedLibraryImage | null;
	onChange: (next: StagedLibraryImage | null) => void;
	disabled: boolean;
}

/** Create mode: the library has no id yet, so the picked image is kept in the form until it is saved. */
export function StagedLibraryImageField({ name, value, onChange, disabled }: StagedLibraryImageFieldProps) {
	const handlePickFile = async (file: File) => {
		const previewUrl = await readAsDataUrl(file);
		onChange({ file, previewUrl });
	};

	return (
		<LibraryImagePicker
			name={name}
			previewUrl={value?.previewUrl}
			isUploading={false}
			isRemoving={false}
			disabled={disabled}
			onPickFile={(file) => detach(handlePickFile(file))}
			onRemove={value ? () => onChange(null) : undefined}
		/>
	);
}
