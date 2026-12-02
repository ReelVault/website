import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";
import { APP_VERSION, WHATS_NEW_LINKS, type WhatsNewLink } from "@/utils/whats-new";

const HIGHLIGHTS = [
	{ id: "filters", label: () => m.whats_new_highlight_filters() },
	{ id: "grouping", label: () => m.whats_new_highlight_grouping() },
	{ id: "rating", label: () => m.whats_new_highlight_rating() },
	{ id: "settings", label: () => m.whats_new_highlight_settings() },
];

const LINK_LABELS: Record<WhatsNewLink["id"], () => string> = {
	view: () => m.whats_new_link_view(),
	notifications: () => m.whats_new_link_notifications(),
	player: () => m.whats_new_link_player(),
	downloads: () => m.whats_new_link_downloads(),
};

export function WhatsNewRelease({ onDismiss }: { onDismiss: () => void }) {
	return (
		<Dialog
			open
			onOpenChange={(next) => {
				if (!next) onDismiss();
			}}
		>
			<DialogContent size="md" data-whats-new="">
				<DialogHeader>
					<DialogTitle>{m.whats_new_title()}</DialogTitle>
					<DialogDescription>
						{m.whats_new_description()} {m.whats_new_version({ version: APP_VERSION })}
					</DialogDescription>
				</DialogHeader>
				<ul className="flex list-disc flex-col gap-2 pl-5">
					{HIGHLIGHTS.map((highlight) => (
						<li key={highlight.id}>{highlight.label()}</li>
					))}
				</ul>
				<div className="flex flex-wrap gap-2">
					{WHATS_NEW_LINKS.map((link) => (
						<Link
							key={link.id}
							to={link.to}
							hash={link.hash}
							className={buttonVariants({ variant: "outline", size: "sm" })}
							onClick={onDismiss}
						>
							{LINK_LABELS[link.id]()}
						</Link>
					))}
				</div>
				<DialogFooter>
					<Button onClick={onDismiss}>{m.whats_new_dismiss()}</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
