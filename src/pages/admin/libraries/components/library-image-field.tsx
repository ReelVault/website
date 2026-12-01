import { Trash2, Upload } from "lucide-react";
import { useRef } from "react";
import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AsyncButton } from "@/components/async-button";
import { LibraryImage } from "@/components/library-image";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

interface LibraryImageFieldProps {
	libraryId: string;
	name: string;
	imageId?: string | null;
}

/** Upload, replace or remove the image shown for a library in navigation and library lists. */
export function LibraryImageField({ libraryId, name, imageId }: LibraryImageFieldProps) {
	const { uploadLibraryImage, removeLibraryImage, isUploadingLibraryImage, isRemovingLibraryImage } = useAdminLibraries();
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		detach(uploadLibraryImage({ libraryId, file }));
	};

	return (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
			<LibraryImage name={name} imageId={imageId} className="size-20 rounded-2xl text-2xl" width={160} />

			<div className="flex min-w-0 flex-col gap-2">
				<div className="flex flex-wrap gap-2">
					<input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
					<AsyncButton
						type="button"
						variant="outline"
						size="sm"
						isPending={isUploadingLibraryImage}
						pendingLabel={m.admin_libraries_image_uploading()}
						disabled={isRemovingLibraryImage}
						onClick={() => fileInputRef.current?.click()}
						className="gap-2"
					>
						<Upload className="size-3.5" aria-hidden="true" />
						{imageId ? m.admin_libraries_image_replace() : m.admin_libraries_image_upload()}
					</AsyncButton>

					{imageId && (
						<AsyncButton
							type="button"
							variant="ghost"
							size="sm"
							isPending={isRemovingLibraryImage}
							pendingLabel={m.admin_libraries_image_removing()}
							disabled={isUploadingLibraryImage}
							onClick={() => detach(removeLibraryImage(libraryId))}
							className="text-destructive gap-2"
						>
							<Trash2 className="size-3.5" aria-hidden="true" />
							{m.admin_libraries_image_remove()}
						</AsyncButton>
					)}
				</div>

				<p className="text-muted-foreground text-xs">{m.admin_libraries_image_hint()}</p>
			</div>
		</div>
	);
}
