import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { cn } from "cn";
import { Clapperboard, type LucideIcon, Tv, Video } from "lucide-react";
import { useEffect, useState } from "react";

import { reelvault } from "@/client/client";
import { detach } from "@/lib/detach";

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

/** Loads the full icon catalog (every selectable lucide icon + search keywords) on demand. */
async function loadLucideIcon(icon: string): Promise<LucideIcon | undefined> {
	const { lucideIconOf } = await import("@/components/library-icon-catalog");

	return lucideIconOf(icon);
}

/**
 * The built-in glyph for an icon value, or the type's default. The icon catalog
 * (every selectable lucide icon plus its search keywords) is a lazy chunk, so a
 * default or uploaded library icon never downloads it; only a `lucide:` value
 * loads it after paint and swaps in the chosen glyph.
 */
function LibraryGlyph({
	icon,
	type,
	className,
}: {
	icon: string | null;
	type: LibraryType;
	className: string | undefined;
}): React.ReactElement {
	const [loaded, setLoaded] = useState<{ icon: string; Glyph: LucideIcon } | null>(null);

	useEffect(() => {
		let cancelled = false;
		const loadIcon = async () => {
			try {
				const Glyph = await loadLucideIcon(icon ?? "");
				if (!cancelled && Glyph) setLoaded({ icon: icon ?? "", Glyph });
			} catch {
				// Keep the type default when the catalog chunk cannot load.
			}
		};

		if (icon?.startsWith("lucide:")) detach(loadIcon());

		return () => {
			cancelled = true;
		};
	}, [icon]);

	const Glyph = icon?.startsWith("lucide:") && loaded?.icon === icon ? loaded.Glyph : DEFAULT_ICONS[type];

	return <Glyph aria-hidden="true" className={className} />;
}

/** Renders one icon value: a preview, an uploaded image, a built-in lucide icon, or the type's default. */
export function LibraryIconView({ libraryId, type, icon, previewUrl, className }: LibraryIconViewProps) {
	if (previewUrl) {
		return <img src={previewUrl} alt="" className={cn("object-contain", className)} />;
	}

	if (libraryId && icon?.startsWith("upload:")) {
		// The stored value is the version: a replaced upload gets a new URL, so the browser does not show the old file.
		return <img src={reelvault.libraries.getLibraryIconUrl(libraryId, icon)} alt="" className={cn("object-contain", className)} />;
	}

	return <LibraryGlyph icon={icon} type={type} className={className} />;
}

interface LibraryIconProps {
	library: Pick<LibraryWithRelations, "id" | "type" | "icon">;
	className?: string;
}

/** A library's icon in navigation and admin lists. */
export function LibraryIcon({ library, className }: LibraryIconProps) {
	return <LibraryIconView libraryId={library.id} type={library.type} icon={library.icon} className={className} />;
}
