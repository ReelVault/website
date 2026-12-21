import { History } from "lucide-react";
import type { ReactNode } from "react";

import { reelvault } from "@/client/client";
import { useAdminEndedLiveSessions } from "@/client/hooks/use-admin-live-activity";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ResponsiveDataList } from "@/components/responsive-data-list";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatDateTime, formatTimestamp } from "@/utils/format-utils";
import { translateLiveActivityKey } from "@/utils/translate-live-activity";

type EndedSession = NonNullable<ReturnType<typeof useAdminEndedLiveSessions>["data"]>["data"][number];

function EndedSessionCard({ session }: { session: EndedSession }) {
	return (
		<Card variant="subtle" padding="compact" className="gap-3">
			<p className="text-foreground text-sm font-semibold break-words">{session.title ?? m.admin_live_ended_untitled()}</p>
			<dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
				<div className="flex flex-col gap-0.5">
					<dt className="text-muted-foreground">{m.admin_live_ended_col_profile()}</dt>
					<dd>{session.profileName ?? "—"}</dd>
				</div>
				<div className="flex flex-col gap-0.5">
					<dt className="text-muted-foreground">{m.admin_live_ended_col_reason()}</dt>
					<dd>{translateLiveActivityKey(session.reason)}</dd>
				</div>
				<div className="flex flex-col gap-0.5">
					<dt className="text-muted-foreground">{m.admin_live_ended_col_duration()}</dt>
					<dd className="tabular-nums">{formatTimestamp(session.durationSeconds)}</dd>
				</div>
				<div className="flex flex-col gap-0.5">
					<dt className="text-muted-foreground">{m.admin_live_ended_col_ended()}</dt>
					<dd>{formatDateTime(session.endedAt)}</dd>
				</div>
			</dl>
			<a
				href={reelvault.admin.logs.getLiveSessionLogUrl(session.sessionId)}
				download
				className="text-primary inline-flex min-h-10 items-center text-sm underline-offset-4 hover:underline"
			>
				{m.admin_live_ended_download_log()}
			</a>
		</Card>
	);
}

/** Playback sessions that ended recently, newest first; the server keeps a bounded history. */
export function EndedSessionsList() {
	const query = useAdminEndedLiveSessions();
	const sessions = query.data?.data ?? [];

	let content: ReactNode;
	if (query.isPending) {
		content = <AppLoadingState />;
	} else if (query.isError && !query.data) {
		content = <AppErrorState title={m.admin_live_failed_to_fetch()} error={query.error} onRetry={() => detach(query.refetch())} />;
	} else if (sessions.length === 0) {
		content = <AppEmptyState title={m.admin_live_ended_empty()} />;
	} else {
		content = (
			<ResponsiveDataList
				items={sessions}
				getKey={(session) => session.sessionId}
				renderTable={(items) => (
					<Table caption={m.admin_live_ended_title()}>
						<TableHeader>
							<TableRow>
								<TableHead>{m.admin_live_ended_col_title()}</TableHead>
								<TableHead>{m.admin_live_ended_col_profile()}</TableHead>
								<TableHead>{m.admin_live_ended_col_reason()}</TableHead>
								<TableHead>{m.admin_live_ended_col_duration()}</TableHead>
								<TableHead>{m.admin_live_ended_col_ended()}</TableHead>
								<TableHead>{m.admin_live_ended_col_log()}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{items.map((session) => (
								<TableRow key={session.sessionId}>
									<TableCell>{session.title ?? m.admin_live_ended_untitled()}</TableCell>
									<TableCell>{session.profileName ?? "—"}</TableCell>
									<TableCell>{translateLiveActivityKey(session.reason)}</TableCell>
									<TableCell>{formatTimestamp(session.durationSeconds)}</TableCell>
									<TableCell>{formatDateTime(session.endedAt)}</TableCell>
									<TableCell>
										<a
											href={reelvault.admin.logs.getLiveSessionLogUrl(session.sessionId)}
											download
											className="text-primary underline-offset-4 hover:underline"
										>
											{m.admin_live_ended_download_log()}
										</a>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
				renderCard={(session) => <EndedSessionCard session={session} />}
			/>
		);
	}

	return (
		<AdminSection
			title={m.admin_live_ended_title()}
			badge={<History className="text-muted-foreground size-4" aria-hidden="true" />}
			contentClassName="flex flex-col gap-3"
		>
			{content}
		</AdminSection>
	);
}
