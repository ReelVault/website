import { useEffect, useState } from "react";

import { type Announcement, subscribePlayerAnnouncements } from "./player-announcer.store";

export function PlayerAnnouncer() {
	const [announcement, setAnnouncement] = useState<Announcement | null>(null);

	useEffect(() => subscribePlayerAnnouncements(setAnnouncement), []);

	return (
		<div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
			{announcement ? <span key={announcement.id}>{announcement.text}</span> : null}
		</div>
	);
}
