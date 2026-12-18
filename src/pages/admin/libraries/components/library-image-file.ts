import { type UploadFileRejection, validateUploadFile } from "@/utils/file-upload-validation";

/** Image formats the library image hint advertises. */
export const LIBRARY_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"] as const;

/** Mirrors `MAX_REQUEST_BODY_BYTES` on the server's library image upload route. */
export const LIBRARY_IMAGE_MAX_BYTES = 50 * 1024 * 1024;

/** Why a picked library image cannot be uploaded, or null when it can. */
export function libraryImageFileError(file: Pick<File, "type" | "size">): UploadFileRejection | null {
	return validateUploadFile(file, { mimeTypes: LIBRARY_IMAGE_MIME_TYPES, maxBytes: LIBRARY_IMAGE_MAX_BYTES });
}
