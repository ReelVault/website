import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { cn } from "cn";
import { Clapperboard, type LucideIcon, Tv, Video } from "lucide-react";
import { reelvault } from "@/client/client";
import { isUploadedIcon, lucideIconOf } from "@/components/library-icon-catalog";

type LibraryType = LibraryWithRelations["type"];

/** The glyph a library shows without its own icon: the same one per type as the admin list. */
const DEFAULT_ICONS: Record<LibraryType, LucideIcon> = {
	movies: Clapperboard,
	tv_shows: Tv,
	local_videos: Video,
};

interface LibraryIconViewProps {
	/** Needed to address an uploaded icon; without it an upload value falls back to the default. */
	libraryId?: string;
	type: LibraryType;
	icon: string | null;
	/** Object URL of a picked image that is not saved yet; shown in place of `icon`. */
	previewUrl?: string;
	className?: string;
}

/** The built-in glyph for an icon value, or the type's default. The glyph components are module-level constants. */
function renderGlyph(icon: string | null, type: LibraryType, className: string | undefined): React.ReactElement {
	const Glyph = lucideIconOf(icon) ?? DEFAULT_ICONS[type];

	return <Glyph aria-hidden="true" className={className} />;
}

/** Renders one icon value: a preview, an uploaded image, a built-in lucide icon, or the type's default. */
export function LibraryIconView({ libraryId, type, icon, previewUrl, className }: LibraryIconViewProps) {
	if (previewUrl) {
		return <img src={previewUrl} alt="" className={cn("object-contain", className)} />;
	}

	if (libraryId && isUploadedIcon(icon)) {
		// The stored value is the version: a replaced upload gets a new URL, so the browser does not show the old file.
		return (
			<img src={reelvault.libraries.getLibraryIconUrl(libraryId, icon ?? undefined)} alt="" className={cn("object-contain", className)} />
		);
	}

	return renderGlyph(icon, type, className);
}

interface LibraryIconProps {
	library: Pick<LibraryWithRelations, "id" | "type" | "icon">;
	className?: string;
}

/** A library's icon in navigation and admin lists. */
export function LibraryIcon({ library, className }: LibraryIconProps) {
	return <LibraryIconView libraryId={library.id} type={library.type} icon={library.icon} className={className} />;
}
