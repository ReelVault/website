import { formatNumber, internFormatterOptions } from "@/utils/format-utils";

const FILE_SIZES = ["Bytes", "KB", "MB", "GB", "TB"] as const;
const SIZE_FRACTION_OPTIONS: Intl.NumberFormatOptions = internFormatterOptions({ maximumFractionDigits: 2 });
const LOG_1024 = Math.log(1024);

const WINDOWS_SEPARATOR = /\\/g;
const TRAILING_SEPARATORS = /\/+$/;

/** Full parent path of a media file, normalising both POSIX and Windows separators. */
export function parentFolderPath(filePath: string): string {
	const normalized = filePath.replace(WINDOWS_SEPARATOR, "/").replace(TRAILING_SEPARATORS, "");
	const separator = normalized.lastIndexOf("/");

	return separator < 0 ? "" : normalized.slice(0, separator);
}

export function formatFileSize(bytes: number): string {
	if (bytes === 0) return "0 Bytes";

	const i = Math.min(Math.floor(Math.log(bytes) / LOG_1024), FILE_SIZES.length - 1);
	const unit = FILE_SIZES[i] ?? "Bytes";

	return `${formatNumber(bytes / 1024 ** i, SIZE_FRACTION_OPTIONS)} ${unit}`;
}
