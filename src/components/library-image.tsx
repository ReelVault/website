import { cn } from "cn";
import { useState } from "react";

import { buildImageUrl } from "@/components/ui/api-image-url";

const WHITESPACE = /\s+/;

/** Up to two letters for a library tile: the initials of its first two words ("Filmy 4K" → "F4"). */
function libraryInitials(name: string): string {
	const words = name.trim().split(WHITESPACE).filter(Boolean);
	const initials = words
		.slice(0, 2)
		.map((word) => word[0] ?? "")
		.join("");

	return initials.toUpperCase() || "?";
}

interface LibraryImageProps {
	name: string;
	imageId?: string | null;
	/** Sizing, radius and typography come from the call site; the server keeps the source aspect ratio. */
	className?: string | undefined;
	/** Requested image width in pixels; the rendered box is controlled by `className`. */
	width?: number;
}

/** A library's uploaded image, or the name's initials when it has none (or the image fails to load). */
export function LibraryImage({ name, imageId, className, width = 96 }: LibraryImageProps) {
	const [failedImageId, setFailedImageId] = useState<string>();
	const showImage = Boolean(imageId) && failedImageId !== imageId;

	return (
		<span
			aria-hidden="true"
			className={cn(
				"border-border bg-muted/40 text-primary flex shrink-0 items-center justify-center overflow-hidden border font-bold",
				className,
			)}
		>
			{showImage && imageId ? (
				<img
					src={buildImageUrl(imageId, { width }) ?? undefined}
					alt=""
					width={width}
					height={width}
					loading="lazy"
					decoding="async"
					className="h-full w-full object-cover"
					onError={() => setFailedImageId(imageId)}
				/>
			) : (
				libraryInitials(name)
			)}
		</span>
	);
}
