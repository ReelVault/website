import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

/** Full pages a preview can point to; ratings intentionally has none yet. */
type MyHubSeeAllTo = "/dashboard" | "/watchlist" | "/movies" | "/downloads" | "/history" | "/upcoming";

export type MyHubSeeAll =
	| { to: Exclude<MyHubSeeAllTo, "/movies"> }
	| { to: "/movies"; search: { watched: "watched"; sortBy: "rating"; sortOrder: "desc" } };

/** The loading, failure and empty states of one hub section, shared by every card row. */
export function MyHubSection({
	id,
	title,
	seeAll,
	query,
	isEmpty,
	emptyTitle,
	emptyDescription,
	errorTitle,
	skeleton,
	children,
}: {
	id: string;
	title: string;
	seeAll?: MyHubSeeAll;
	query: {
		isPending: boolean;
		isError: boolean;
		error: Error | null;
		refetch: () => Promise<unknown>;
		data?: unknown;
	};
	isEmpty: boolean;
	emptyTitle: string;
	emptyDescription: string;
	errorTitle: string;
	skeleton: ReactNode;
	children: ReactNode;
}) {
	const hasRefreshNote = !query.isPending && query.isError && query.data !== undefined;

	let content: ReactNode;
	if (query.isPending) content = skeleton;
	else if (query.isError && query.data === undefined)
		content = <AppErrorState title={errorTitle} error={query.error} onRetry={() => detach(query.refetch())} />;
	else if (isEmpty) content = <AppEmptyState title={emptyTitle} description={emptyDescription} />;
	else content = children;

	return (
		<section aria-labelledby={id} className="flex flex-col gap-4">
			<SectionHeading
				id={id}
				title={title}
				action={
					seeAll && (
						<Button
							variant="ghost"
							tone="muted"
							nativeButton={false}
							render={seeAll.to === "/movies" ? <Link to="/movies" search={seeAll.search} /> : <Link to={seeAll.to} />}
						>
							{m.web_row_see_all()}
						</Button>
					)
				}
			/>

			{hasRefreshNote && (
				<div className="flex flex-wrap items-center gap-3">
					<span className="text-destructive text-sm" role="status">
						{m.components_states_refresh_failed()}
					</span>
					<Button type="button" variant="outline" size="sm" onClick={() => detach(query.refetch())}>
						{m.common_try_again()}
					</Button>
				</div>
			)}
			{content}
		</section>
	);
}
