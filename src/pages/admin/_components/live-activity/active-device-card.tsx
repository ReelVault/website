import type { AdminActiveDeviceItem } from "@reelvault/sdk";

import { Card } from "@/components/ui/card";
import { formatTimeAgo } from "@/utils/format-utils";

import { DeviceIcon } from "./device-icon";
import { clientLabel } from "./live-activity-utils";

export function ActiveDeviceCard({ device }: { device: AdminActiveDeviceItem }) {
	return (
		<Card size="xs" variant="subtle" padding="dense" orientation="horizontal" className="items-center justify-between">
			<div className="flex min-w-0 items-center gap-3">
				<div className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
					<DeviceIcon name={device.clientName || device.os || ""} />
				</div>

				<div className="min-w-0">
					<p className="text-foreground truncate text-xs font-semibold">{clientLabel(device.clientName)}</p>
					<p className="text-muted-foreground truncate text-xs">
						{device.userName} {device.ipAddress ? `• ${device.ipAddress}` : ""}
					</p>
				</div>
			</div>

			<span className="text-muted-foreground shrink-0 text-right font-mono text-xs">{formatTimeAgo(device.lastSeenAt)}</span>
		</Card>
	);
}
