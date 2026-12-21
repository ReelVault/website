import type { QuickConnectInitiator } from "@reelvault/sdk/common";

import { m } from "@/paraglide/messages";
import { formatTimeAgo } from "@/utils/format-utils";
import { readBrowserName, readOsName } from "@/utils/user-agent-utils";

interface QuickConnectRequestDetailsProps {
	/** Who started the code. Absent when the server does not send it. */
	initiator: QuickConnectInitiator | undefined;
}

/** The device, address and start time of the request a code belongs to, shown before the user confirms it. */
export function QuickConnectRequestDetails({ initiator }: QuickConnectRequestDetailsProps) {
	if (initiator === undefined) {
		return <p className="text-muted-foreground text-sm">{m.auth_quick_connect_request_unavailable()}</p>;
	}

	const userAgent = initiator.userAgent ?? undefined;
	const deviceParts = userAgent === undefined ? [] : [readBrowserName(userAgent), readOsName(userAgent)];
	const deviceName = deviceParts.filter((part): part is string => part !== undefined).join(" · ");

	return (
		<dl className="grid w-full grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-left text-sm">
			<dt className="text-muted-foreground">{m.auth_quick_connect_request_device()}</dt>
			<dd className="min-w-0 truncate font-medium" title={userAgent}>
				{deviceName === "" ? m.user_unknown_device() : deviceName}
			</dd>

			<dt className="text-muted-foreground">{m.auth_quick_connect_request_address()}</dt>
			<dd className="min-w-0 truncate font-mono">{initiator.address ?? m.auth_quick_connect_request_address_unknown()}</dd>

			<dt className="text-muted-foreground">{m.auth_quick_connect_request_started()}</dt>
			<dd>{formatTimeAgo(initiator.initiatedAt)}</dd>
		</dl>
	);
}
