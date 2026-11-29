import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useViewer } from "@/client/hooks/use-viewer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";
import {
	APP_VERSION,
	markWhatsNewReleaseSeen,
	readSeenWhatsNewRelease,
	shouldShowWhatsNew,
	WHATS_NEW_LINKS,
	type WhatsNewLink,
	whatsNewReleaseKey,
} from "@/utils/whats-new";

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

function WhatsNewRelease({ serverVersion }: { serverVersion: string }) {
	const key = whatsNewReleaseKey(APP_VERSION, serverVersion);
	const [seen, setSeen] = useState(readSeenWhatsNewRelease);

	// A first visit is not an update; record that release so the next one can be announced.
	useEffect(() => {
		if (seen === null) markWhatsNewReleaseSeen(key);
	}, [key, seen]);

	const dismiss = () => {
		markWhatsNewReleaseSeen(key);
		setSeen(key);
	};

	if (!shouldShowWhatsNew(key, seen)) return null;

	return (
		<Dialog
			open
			onOpenChange={(next) => {
				if (!next) dismiss();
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
							onClick={dismiss}
						>
							{LINK_LABELS[link.id]()}
						</Link>
					))}
				</div>
				<DialogFooter>
					<Button onClick={dismiss}>{m.whats_new_dismiss()}</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

/** Bootstrap supplies the server version; package.json supplies the web build version. */
export function WhatsNewDialog() {
	const { viewer } = useViewer();
	const serverVersion = viewer?.server.version;

	if (!serverVersion) return null;

	return <WhatsNewRelease serverVersion={serverVersion} />;
}
