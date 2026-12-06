/** Largest library icon the picker accepts, in bytes. */
const LIBRARY_ICON_MAX_BYTES = 256 * 1024;

const LIBRARY_ICON_MIME_TYPES = ["image/png", "image/webp", "image/jpeg", "image/svg+xml"] as const;

/** Value of the file input's `accept` attribute. */
export const LIBRARY_ICON_ACCEPT = LIBRARY_ICON_MIME_TYPES.join(",");

/** Why a picked file cannot be used as a library icon, or null when it can. */
export function libraryIconFileError(file: Pick<File, "type" | "size">): "type" | "size" | null {
	if (!(LIBRARY_ICON_MIME_TYPES as readonly string[]).includes(file.type)) return "type";
	if (file.size > LIBRARY_ICON_MAX_BYTES) return "size";

	return null;
}
