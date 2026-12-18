import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

const STAR_FILENAME_REGEX = /filename\*\s*=\s*(?:[A-Za-z0-9_-]+'')?"?([^";]+)"?/i;
const PLAIN_FILENAME_REGEX = /filename\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;]+))/i;

/** The server's attachment filename from `Content-Disposition`, in either the RFC 5987 or plain form. */
function filenameFromContentDisposition(header: string | null): string | undefined {
	if (!header) return undefined;

	const starred = STAR_FILENAME_REGEX.exec(header)?.[1];
	if (starred) {
		try {
			return decodeURIComponent(starred.trim());
		} catch {
			return starred.trim();
		}
	}

	const plain = PLAIN_FILENAME_REGEX.exec(header);
	const filename = (plain?.[1] ?? plain?.[2])?.trim().replace(/\\(.)/g, "$1");

	return filename?.length ? filename : undefined;
}

/**
 * Hands bytes to the browser as a download. The anchor must be in the document
 * while clicked (Firefox ignores detached anchors) and the object URL stays
 * alive until the next task so the browser can start the download first.
 */
export function saveBlobAsDownload(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.style.display = "none";
	document.body.append(link);
	try {
		link.click();
	} finally {
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 0);
	}
}

/**
 * Saves an authenticated raw SDK response as a browser download: the SDK sends
 * the session cookie, the server's bytes and filename go straight to the
 * browser, and the object URL is revoked after the click. A failed request
 * (or a non-OK response from a transport that did not throw) shows an error
 * toast instead of starting a download.
 */
export async function downloadResponse(
	request: Promise<Response>,
	options: { fallbackFilename?: string | undefined; errorMessage?: string | undefined } = {},
): Promise<void> {
	const fail = (error: unknown) => toastError(options.errorMessage ?? m.download_failed(), error);

	let response: Response;
	try {
		response = await request;
	} catch (error) {
		fail(error);

		return;
	}
	if (!response.ok) {
		fail(new Error(`Download failed with status ${response.status}`));

		return;
	}

	try {
		const filename = filenameFromContentDisposition(response.headers.get("content-disposition")) ?? options.fallbackFilename ?? "";
		saveBlobAsDownload(await response.blob(), filename);
	} catch (error) {
		fail(error);
	}
}
