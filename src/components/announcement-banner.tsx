import type { AnnouncementLevel } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useState } from "react";
import { useViewer } from "@/client/hooks/use-viewer";
import { XIcon } from "@/components/eager-icons";
import { m } from "@/paraglide/messages";
import { announcementRevision, dismissAnnouncementRevision, readDismissedAnnouncementRevision } from "@/utils/announcement-dismissal";
import { safeAnnouncementLink } from "@/utils/announcement-link";
import { Button } from "./ui/button";

const LEVEL_LABEL: Record<AnnouncementLevel, () => string> = {
	info: m.announcement_level_info,
	warning: m.announcement_level_warning,
	critical: m.announcement_level_critical,
};

const LEVEL_CLASS: Record<AnnouncementLevel, string> = {
	info: "border-info/30 bg-info/10 text-info-foreground",
	warning: "border-warning/40 bg-warning/15 text-warning-foreground",
	critical: "border-destructive/50 bg-destructive/15 text-destructive-foreground",
};

/**
 * Server-owned announcement in the app header. The only local state is the
 * dismissed revision: closing hides this announcement until the server publishes
 * a new one. No HTML is rendered — title, message and link text are plain text.
 */
export function AnnouncementBanner() {
	const { viewer } = useViewer();
	const announcement = viewer?.announcement;
	const [dismissedRevision, setDismissedRevision] = useState(readDismissedAnnouncementRevision);

	if (!announcement?.active) return null;

	const revision = announcementRevision(announcement.id, announcement.updatedAt);
	if (dismissedRevision === revision) return null;

	const link = safeAnnouncementLink(announcement.link, window.location.origin);
	const levelClass = LEVEL_CLASS[announcement.level];
	const close = () => {
		dismissAnnouncementRevision(revision);
		setDismissedRevision(revision);
	};

	return (
		<div
			data-announcement-banner=""
			data-level={announcement.level}
			role={announcement.level === "critical" ? "alert" : "status"}
			className={cn("fixed inset-x-0 top-0 z-(--z-banner) border-b", levelClass)}
		>
			<div className="cinema-shell flex h-10 min-w-0 items-center gap-2 text-xs">
				<span className="sr-only">{LEVEL_LABEL[announcement.level]()}</span>
				<span className="max-w-48 shrink-0 truncate font-semibold">{announcement.title}</span>
				<span className="min-w-0 flex-1 truncate">{announcement.message}</span>
				{link?.external ? (
					<a href={link.href} target="_blank" rel="noopener noreferrer" className="shrink-0 underline underline-offset-2">
						{m.announcement_link()}
					</a>
				) : (
					link && (
						<Link to={link.href} className="shrink-0 underline underline-offset-2">
							{m.announcement_link()}
						</Link>
					)
				)}
				<Button variant="ghost" size="sm" className="ml-auto" aria-label={m.announcement_dismiss()} onClick={close}>
					<XIcon aria-hidden="true" />
				</Button>
			</div>
		</div>
	);
}
