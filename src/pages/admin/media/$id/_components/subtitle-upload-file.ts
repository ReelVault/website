import { type UploadFileRejection, validateUploadFile } from "@/utils/file-upload-validation";

/** Subtitle file extensions the upload form and server accept. */
export const SUBTITLE_UPLOAD_EXTENSIONS = [".srt", ".vtt", ".ass"] as const;

/** Mirrors `SUBTITLE_UPLOAD_MAX_SIZE` (1 MiB) in the server's subtitle route. */
export const SUBTITLE_UPLOAD_MAX_BYTES = 1024 * 1024;

/** Why a picked subtitle file cannot be uploaded, or null when it can. */
export function subtitleUploadFileError(file: Pick<File, "name" | "size">): UploadFileRejection | null {
	return validateUploadFile(file, { extensions: SUBTITLE_UPLOAD_EXTENSIONS, maxBytes: SUBTITLE_UPLOAD_MAX_BYTES });
}
