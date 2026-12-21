import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { RefObject } from "react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

import { PlayerEqualizerPanel } from "./player-equalizer-panel";

interface PlayerEqualizerDrawerProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	finalFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Equalizer as a drawer from the top edge. It is non-modal: no backdrop and no
 * focus trap, so the video stays visible and seekable while the settings are
 * tuned against the playing picture. The `data-player-nonmodal` marker lets
 * the global shortcuts keep working while it is open, and closing returns
 * focus to the trigger that opened it (the settings button).
 */
export function PlayerEqualizerDrawer({ open, onOpenChange, finalFocusRef }: PlayerEqualizerDrawerProps) {
	const popupRef = useRef<HTMLDivElement | null>(null);

	return (
		<Dialog.Root open={open} onOpenChange={onOpenChange} modal={false}>
			<Dialog.Portal>
				<Dialog.Popup
					ref={popupRef}
					data-player-nonmodal="true"
					finalFocus={finalFocusRef}
					initialFocus={() => popupRef.current?.querySelector<HTMLElement>('[role="slider"]') ?? true}
					className="border-border bg-popover text-popover-foreground fixed inset-x-0 top-0 z-50 flex max-h-[45svh] flex-col gap-3 overflow-y-auto border-b px-4 py-4 shadow-xl transition-transform duration-200 data-ending-style:-translate-y-full data-starting-style:-translate-y-full sm:px-8"
				>
					<div className="flex items-center justify-between gap-3">
						<Dialog.Title className="text-sm font-semibold">{m.player_audio_equalizer()}</Dialog.Title>
						<Dialog.Close render={<Button variant="ghost" size="icon-sm" aria-label={m.common_close()} />}>
							<X className="size-4" aria-hidden="true" />
						</Dialog.Close>
					</div>
					<PlayerEqualizerPanel />
				</Dialog.Popup>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
