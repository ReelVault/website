import { resolveApiPath } from "@/client/client";
import { getDevicePixelRatio, imageWidthForDisplay, snapImageQuality, snapImageWidth } from "@/utils/image-dpr";
import type { ImageLoaderProps } from "./image";

const FILL_CSS_WIDTHS = [384, 640, 1080, 1500] as const;

export function buildImageUrl(
	fileId: string | null | undefined,
	options?: {
		width?: number;
		height?: number;
		quality?: number;
		cacheKey?: string | number | Date | null;
	},
): string | null {
	if (!fileId) return null;

	const imagePath = `/v1/images/${encodeURIComponent(fileId)}`;
	const pageOrigin = typeof window === "undefined" ? "http://localhost" : window.location.origin;
	let url: URL;
	try {
		url = new URL(resolveApiPath(imagePath));
	} catch {
		// An invalid base must not break rendering; use the page origin.
		url = new URL(imagePath, pageOrigin);
	}

	if (options?.cacheKey != null) {
		url.searchParams.set("v", String(options.cacheKey));
	}

	if (options?.width) {
		const snappedWidth = snapImageWidth(options.width);
		url.searchParams.set("width", String(snappedWidth));
		url.searchParams.set("w", String(snappedWidth));
	}

	if (options?.height) {
		const snappedHeight = snapImageWidth(options.height);
		url.searchParams.set("height", String(snappedHeight));
	}

	if (options?.quality) {
		const quality = snapImageQuality(options.quality);
		url.searchParams.set("quality", String(quality));
		url.searchParams.set("q", String(quality));
	}

	return url.toString();
}

export function apiImageLoader({ src, width, quality }: ImageLoaderProps): string {
	if (!src.includes("/v1/images/")) return src;

	try {
		const url = new URL(src, window.location.origin);
		const snapped = snapImageWidth(imageWidthForDisplay(width, getDevicePixelRatio()));
		url.searchParams.set("width", String(snapped));
		url.searchParams.set("w", String(snapped));
		if (quality) {
			url.searchParams.set("quality", String(quality));
			url.searchParams.set("q", String(quality));
		}

		return url.toString();
	} catch {
		return src;
	}
}

/** Candidate URLs for a fill image (CSS widths) or a fixed-size image (1x/2x). */
export function buildImageSrcSet(
	fileId: string | null | undefined,
	cacheKey: string | number | Date | null | undefined,
	fill: boolean,
	width: number,
): string | undefined {
	const candidates: string[] = [];
	if (fileId) {
		if (fill) {
			const dpr = getDevicePixelRatio();
			for (const cssWidth of FILL_CSS_WIDTHS) {
				const resourceWidth = imageWidthForDisplay(cssWidth, dpr);
				const url = buildImageUrl(fileId, { width: resourceWidth, cacheKey });
				if (url) candidates.push(`${url} ${resourceWidth}w`);
			}
		} else {
			for (const scale of [1, 2]) {
				const url = buildImageUrl(fileId, { width: snapImageWidth(width * scale), cacheKey });
				if (url) candidates.push(`${url} ${scale}x`);
			}
		}
	}

	return candidates.length > 0 ? candidates.join(", ") : undefined;
}
