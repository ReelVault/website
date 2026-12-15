import { imageUrl } from "@reelvault/sdk/client";
import { resolveApiPath } from "@/client/client";
import { getDevicePixelRatio, imageWidthForDisplay, snapImageQuality, snapImageWidth } from "@/utils/image-dpr";
import type { ImageLoaderProps } from "./image";

// Fill candidates reach the largest stored backdrop (1920 px), so a wide DPR-2
// display is not stretched from 1500 px. The Image component's fallback list has the same top width.
const FILL_CSS_WIDTHS = [384, 640, 1080, 1500, 1920] as const;

/** The SDK-owned image path prefix (`/v1/images/`), used to recognize image URLs the loader can size. */
const IMAGE_PATH_PREFIX = imageUrl("x").slice(0, -1);

/**
 * Quality for every display request. The server defaults to 60 when a request has
 * no `quality`, and that re-encodes already-lossy stored variants (posters and
 * backdrops are stored at q75) into visibly softer images. 85 is the highest
 * supported value and the one the server uses for library, logo and avatar art.
 */
export const DISPLAY_IMAGE_QUALITY = 85;

const ABSOLUTE_URL_REGEX = /^[a-z][a-z\d+.-]*:/i;

/** Absolute base for an image path, falling back to the page origin when the API base is relative. */
function imageUrlBase(imagePath: string): string {
	const pageOrigin = typeof window === "undefined" ? "http://localhost" : window.location.origin;
	try {
		const resolved = resolveApiPath(imagePath);
		if (ABSOLUTE_URL_REGEX.test(resolved)) return resolved;
	} catch {
		// An invalid base must not break rendering; use the page origin.
	}

	return `${pageOrigin}${imagePath}`;
}

function imageUrlWithBase(
	base: string,
	options?: {
		width?: number;
		height?: number;
		quality?: number;
		cacheKey?: string | number | Date | null;
	},
): string {
	const params = new URLSearchParams();

	if (options?.cacheKey != null) {
		params.set("v", String(options.cacheKey));
	}

	if (options?.width) {
		const snappedWidth = snapImageWidth(options.width);
		params.set("width", String(snappedWidth));
		params.set("w", String(snappedWidth));
	}

	if (options?.height) {
		const snappedHeight = snapImageWidth(options.height);
		params.set("height", String(snappedHeight));
	}

	if (options?.quality) {
		const quality = snapImageQuality(options.quality);
		params.set("quality", String(quality));
		params.set("q", String(quality));
	}

	const search = params.toString();

	return search.length === 0 ? base : `${base}?${search}`;
}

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

	return imageUrlWithBase(imageUrlBase(imageUrl(fileId)), options);
}

export function apiImageLoader({ src, width, quality }: ImageLoaderProps): string {
	if (!src.includes(IMAGE_PATH_PREFIX)) return src;

	try {
		const url = new URL(src, window.location.origin);
		const snapped = snapImageWidth(imageWidthForDisplay(width, getDevicePixelRatio()));
		url.searchParams.set("width", String(snapped));
		url.searchParams.set("w", String(snapped));
		const requestedQuality = quality ?? DISPLAY_IMAGE_QUALITY;
		url.searchParams.set("quality", String(requestedQuality));
		url.searchParams.set("q", String(requestedQuality));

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
		const base = imageUrlBase(imageUrl(fileId));
		if (fill) {
			const dpr = getDevicePixelRatio();
			// The DPR cap can map two CSS widths to one resource width; a duplicate descriptor is dropped.
			const resourceWidths = new Set<number>();
			for (const cssWidth of FILL_CSS_WIDTHS) {
				const resourceWidth = imageWidthForDisplay(cssWidth, dpr);
				if (resourceWidths.has(resourceWidth)) continue;
				resourceWidths.add(resourceWidth);
				const url = imageUrlWithBase(base, { width: resourceWidth, cacheKey, quality: DISPLAY_IMAGE_QUALITY });
				candidates.push(`${url} ${resourceWidth}w`);
			}
		} else {
			for (const scale of [1, 2]) {
				const url = imageUrlWithBase(base, { width: snapImageWidth(width * scale), cacheKey, quality: DISPLAY_IMAGE_QUALITY });
				candidates.push(`${url} ${scale}x`);
			}
		}
	}

	return candidates.length > 0 ? candidates.join(", ") : undefined;
}
