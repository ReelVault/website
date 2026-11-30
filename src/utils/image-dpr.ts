import { IMAGE_SUPPORTED_QUALITIES, IMAGE_SUPPORTED_WIDTHS } from "@reelvault/sdk/common/images";
import { getImageWidthLimit } from "./web-display-preferences";

/** Browsers report fractional DPR on zoom; cap it so a 3x phone never asks for 4x images. */
export function getDevicePixelRatio(): number {
	if (typeof window === "undefined") return 1;

	return normalizeDpr(window.devicePixelRatio);
}

function normalizeDpr(dpr: number): number {
	return Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr, 3) : 1;
}

/** CSS width → requested image width, capped by the user's quality limit. */
export function imageWidthForDpr(cssWidth: number, dpr: number, limit: number = getImageWidthLimit()): number {
	const scaled = Math.round(cssWidth * normalizeDpr(dpr));

	return Math.max(1, Math.min(scaled, limit));
}

/** Reuse the server-supported widths; never request a size the image route rejects. */
export function snapImageWidth(targetWidth: number, limit: number = getImageWidthLimit()): number {
	const rounded = Math.round(targetWidth);
	const candidates = IMAGE_SUPPORTED_WIDTHS.filter((width) => width <= limit);
	const maxWidth = candidates[candidates.length - 1] ?? IMAGE_SUPPORTED_WIDTHS[0];

	return candidates.find((width) => width >= rounded) ?? maxWidth;
}

export function imageWidthForDisplay(cssWidth: number, dpr: number, limit: number = getImageWidthLimit()): number {
	return snapImageWidth(imageWidthForDpr(cssWidth, dpr, limit), limit);
}

export function snapImageQuality(quality: number): number {
	const maxQuality = IMAGE_SUPPORTED_QUALITIES[IMAGE_SUPPORTED_QUALITIES.length - 1] ?? IMAGE_SUPPORTED_QUALITIES[0];

	return IMAGE_SUPPORTED_QUALITIES.find((candidate) => candidate >= quality) ?? maxQuality;
}
