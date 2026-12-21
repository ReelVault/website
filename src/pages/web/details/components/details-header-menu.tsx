import { MoreVertical } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { usePlaybackMutations } from "@/client/hooks/use-me-playback";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import type { DetailsHeaderMenuProps } from "./details-header-menu-content";

// The menu items (action decisions, plugin slot, lazy dialog warmers) load on
// first open or hover; the trigger button stays in the details chunk.
const LazyDetailsHeaderMenuContent = lazy(async () => {
	const mod = await import("./details-header-menu-content");

	return { default: mod.DetailsHeaderMenuContent };
});

const preloadDetailsHeaderMenuContent = () => import("./details-header-menu-content");
const warmDetailsHeaderMenuContent = () => detach(preloadDetailsHeaderMenuContent());

export function DetailsHeaderMenu(props: DetailsHeaderMenuProps) {
	const { metadataId, playableMediaFileId } = props;
	const { resetProgress } = usePlaybackMutations(metadataId);
	// The confirm dialog lives outside the popup: selecting the item closes the menu and would unmount it.
	const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const warmContent = warmDetailsHeaderMenuContent;

	return (
		<>
			<DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
				<DropdownMenuTrigger
					aria-label={m.plugins_bugs_more_options()}
					render={<Button variant="outline" size="icon-lg" />}
					onPointerEnter={warmContent}
					onFocus={warmContent}
				>
					<MoreVertical className="size-4" aria-hidden="true" />
				</DropdownMenuTrigger>
				{isMenuOpen && (
					<DropdownMenuContent align="start" className="w-64">
						<Suspense fallback={null}>
							<LazyDetailsHeaderMenuContent {...props} onResetTitleRequest={() => setIsResetConfirmOpen(true)} />
						</Suspense>
					</DropdownMenuContent>
				)}
			</DropdownMenu>
			{playableMediaFileId && (
				<ConfirmAction
					open={isResetConfirmOpen}
					onOpenChange={setIsResetConfirmOpen}
					title={m.components_cw_reset_progress_confirm()}
					description={m.components_cw_clear_progress_warning()}
					confirmLabel={m.components_cw_reset_progress_button()}
					onConfirm={() => resetProgress(playableMediaFileId, "title")}
				/>
			)}
		</>
	);
}
