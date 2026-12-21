import { cn } from "cn";
import type { ComponentProps } from "react";

import { apiImageLoader, buildImageSrcSet, buildImageUrl, DISPLAY_IMAGE_QUALITY } from "./api-image-url";
import { Image } from "./image";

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

	const source = fileId && buildImageUrl(fileId, { width, cacheKey, quality: DISPLAY_IMAGE_QUALITY });
	const placeholderSrc = placeholder && fileId ? buildImageUrl(fileId, { width: 32, quality: 45, cacheKey }) : undefined;
	const srcSet = buildImageSrcSet(fileId, cacheKey, props.fill === true, width);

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
