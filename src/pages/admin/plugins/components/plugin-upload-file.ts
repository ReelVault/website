import { type UploadFileRejection, validateUploadFile } from "@/utils/file-upload-validation";

/** Extensions the server's archive installer accepts. */
export const PLUGIN_ARCHIVE_EXTENSIONS = [".zip", ".tar", ".tgz", ".gz"] as const;

/** Mirrors `MAX_REQUEST_BODY_BYTES` in the server's upload route. */
export const PLUGIN_ARCHIVE_MAX_BYTES = 50 * 1024 * 1024;

/** Why a picked plugin archive cannot be queued, or null when it can. */
export function pluginArchiveFileError(file: Pick<File, "name" | "size">): UploadFileRejection | null {
	return validateUploadFile(file, { extensions: PLUGIN_ARCHIVE_EXTENSIONS, maxBytes: PLUGIN_ARCHIVE_MAX_BYTES });
}
