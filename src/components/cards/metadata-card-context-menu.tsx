import {
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { DetailsEpisodePlaylistSubmenu } from "@/pages/web/details/components/details-episode-playlist-submenu";
import { m } from "@/paraglide/messages";

import type { MetadataCardMenuState } from "./metadata-card-menu-items";
import { type MenuParts, MetadataCardMenuSections } from "./metadata-card-menu-sections";

const BASE_PARTS: MenuParts = {
	Group: ContextMenuGroup,
	Item: ContextMenuItem,
	Label: ContextMenuLabel,
	Separator: ContextMenuSeparator,
	shortcut: <ContextMenuShortcut>{m.common_key_enter()}</ContextMenuShortcut>,
};

export function MetadataCardContextMenu(state: MetadataCardMenuState) {
	const parts: MenuParts = { ...BASE_PARTS, playlist: <DetailsEpisodePlaylistSubmenu episodeId={state.metadataId} /> };

	return (
		<ContextMenuContent className="w-64">
			<MetadataCardMenuSections state={state} parts={parts} />
		</ContextMenuContent>
	);
}
