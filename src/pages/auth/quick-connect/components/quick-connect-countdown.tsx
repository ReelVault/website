import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

import { noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatCountdown } from "@/utils/format-utils";

interface QuickConnectCountdownProps {
	expiresAt: number;
	onExpire?: () => void;
}

/** "Valid for: 4:59", counting down to `expiresAt`. Calls `onExpire` once the time is up. */
export function QuickConnectCountdown({ expiresAt, onExpire }: QuickConnectCountdownProps) {
	const [remainingSeconds, setRemainingSeconds] = useState(() => Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));

	useEffect(() => {
		// Returns whether time is left. At zero the expiry is reported once, and the timer stops with it.
		const tick = (): boolean => {
			const left = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
			setRemainingSeconds(left);
			if (left > 0) return true;

			onExpire?.();

			return false;
		};

		if (!tick()) return noopCleanup;

		const timer = setInterval(() => {
			if (!tick()) clearInterval(timer);
		}, 1000);

		return () => clearInterval(timer);
	}, [expiresAt, onExpire]);

	return (
		<div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
			<Clock className="size-3.5" aria-hidden="true" /> {m.auth_valid_for_label()}{" "}
			<span className="text-foreground font-bold">{formatCountdown(remainingSeconds)}</span>
		</div>
	);
}
