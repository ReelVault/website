import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { useAutoDeletePreview } from "@/client/hooks/use-downloads";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

/** Read-only preview: the server's daily sweep is the only thing that removes downloads. */
export function AutoDeletePreviewSection() {
	const { data, isLoading, isError } = useAutoDeletePreview();
	const retentionDays = data?.retentionDays ?? 0;
	const note = retentionDays === 0 ? m.user_downloads_auto_delete_off() : m.user_downloads_auto_delete_delay({ days: retentionDays });
	let countView: ReactNode;

	if (isLoading) countView = <Skeleton className="h-4 w-48" />;
	else if (isError && data === undefined)
		countView = (
			<p className="text-muted-foreground text-xs" role="status">
				{m.user_downloads_auto_delete_unavailable()}
			</p>
		);
	else
		countView = (
			<>
				<p className="text-sm" aria-live="polite">
					{m.user_downloads_auto_delete_count({ count: data?.count ?? 0 })}
				</p>
				<p className="text-muted-foreground text-xs">{note}</p>
			</>
		);

	return (
		<Card variant="subtle" padding="none">
			<section className="flex flex-col gap-2 p-4" aria-labelledby="auto-delete-preview-title">
				<div className="flex items-center gap-2">
					<ShieldCheck className="text-muted-foreground size-4" aria-hidden="true" />
					<h2 id="auto-delete-preview-title" className="font-heading text-sm font-bold">
						{m.user_downloads_auto_delete_title()}
					</h2>
				</div>
				{countView}
			</section>
		</Card>
	);
}
