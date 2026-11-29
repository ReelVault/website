import { cn } from "cn";
import type { ComponentProps } from "react";
import { getReelVaultApiUrl } from "@/client/client";
import { getDevicePixelRatio, imageWidthForDisplay, snapImageQuality, snapImageWidth } from "@/utils/image-dpr";
import { Image, type ImageLoaderProps } from "./image";

// The same fill widths the Image component uses; each candidate is snapped to
// a supported resource width with DPR and the user's quality limit applied.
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

	// `getReelVaultApiUrl()` may be relative (`/api`) or an IPv6 origin. Resolve
	// it against the page origin so `new URL` never throws during render.
	const pageOrigin = typeof window === "undefined" ? "http://localhost" : window.location.origin;
	let base: string;
	try {
		base = new URL(getReelVaultApiUrl(), pageOrigin).toString();
	} catch {
		base = pageOrigin;
	}

	const url = new URL(`/v1/images/${encodeURIComponent(fileId)}`, base);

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

export function ApiImage({
	fileId,
	cacheKey,
	placeholder = true,
	zoom = false,
	dim,
	blurred = false,
	className,
	...props
}: Omit<ComponentProps<typeof Image>, "src"> & {
	fileId: string | undefined | null;
	cacheKey?: string | number | Date | null;
	placeholder?: boolean;
	zoom?: boolean;
	dim?: 25 | 50 | 55;
	blurred?: boolean;
}) {
	let width = 500;
	if (props.width) {
		width = Number(props.width);
	} else if (props.fill) {
		width = 1080;
	}

	const source = fileId && buildImageUrl(fileId, { width, cacheKey });
	const placeholderSrc = placeholder && fileId ? buildImageUrl(fileId, { width: 32, quality: 45, cacheKey }) : undefined;
	const dpr = getDevicePixelRatio();
	const candidates: string[] = [];
	if (fileId) {
		if (props.fill) {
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
	const srcSet = candidates.length > 0 ? candidates.join(", ") : undefined;

	return (
		<Image
			src={source}
			placeholderSrc={placeholderSrc}
			srcSet={srcSet}
			loader={apiImageLoader}
			className={cn(
				"object-cover",
				// The blur lives in the UI component: call sites only pass the boolean token.
				blurred && "scale-105 blur-sm",
				zoom && "transition-transform duration-300 group-hover:scale-105",
				dim === 25 && "opacity-25",
				dim === 50 && "opacity-50",
				dim === 55 && "opacity-55",
				className,
			)}
			{...props}
		/>
	);
}
