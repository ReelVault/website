import { Link } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { useLibrariesQuery } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { UpcomingDay } from "./components/upcoming-day";
import { useUpcomingPage } from "./use-upcoming-page";

export default function UpcomingPage() {
	usePageTitle(m.web_upcoming_title());
	const { query, groups, filters, page, total, totalPages, actions } = useUpcomingPage();
	const movieLibraries = useLibrariesQuery("movies").data?.data ?? [];
	const seriesLibraries = useLibrariesQuery("tv_shows").data?.data ?? [];
	const libraries = [...movieLibraries, ...seriesLibraries];

	return (
		<div className="cinema-page">
			<main className="cinema-shell relative">
				<header className="pb-8">
					<h1 className="cinema-title flex items-center gap-3">
						<CalendarDays className="size-7" aria-hidden="true" />
						{m.web_upcoming_title()}
					</h1>
					<p className="text-muted-foreground mt-2 max-w-2xl text-sm">{m.web_upcoming_description()}</p>
				</header>

				<form
					className="border-border/70 bg-card/40 mb-6 grid gap-4 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
					onSubmit={(event) => event.preventDefault()}
				>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="upcoming-from">{m.web_upcoming_from()}</Label>
						<Input id="upcoming-from" type="date" value={filters.from} onChange={(event) => actions.setFrom(event.target.value)} />
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="upcoming-to">{m.web_upcoming_to()}</Label>
						<Input id="upcoming-to" type="date" value={filters.to} onChange={(event) => actions.setTo(event.target.value)} />
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="upcoming-type">{m.web_upcoming_type()}</Label>
						<Select value={filters.type} onValueChange={(value) => actions.setType(value)}>
							<SelectTrigger id="upcoming-type">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="any">{m.web_upcoming_all_types()}</SelectItem>
								<SelectItem value="movie">{m.web_upcoming_type_movie()}</SelectItem>
								<SelectItem value="episode">{m.web_upcoming_type_episode()}</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="upcoming-library">{m.web_upcoming_library()}</Label>
						<Select value={filters.libraryId ?? "all"} onValueChange={actions.setLibrary}>
							<SelectTrigger id="upcoming-library">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">{m.web_upcoming_all_libraries()}</SelectItem>
								{libraries.map((library) => (
									<SelectItem key={library.id} value={library.id}>
										{library.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				</form>

				<p className="text-muted-foreground mb-2 text-sm" aria-live="polite">
					{m.web_upcoming_results({ count: total })}
				</p>

				{query.isLoading && <AppLoadingState />}

				{query.isError && (
					<AppErrorState
						title={m.web_upcoming_fetch_failed()}
						description={null}
						error={query.error}
						onRetry={() => {
							detach(query.refetch());
						}}
					/>
				)}

				{!(query.isLoading || query.isError) && groups.length === 0 && (
					<AppEmptyState
						title={m.web_upcoming_empty()}
						description={m.web_upcoming_empty_hint()}
						action={
							<Button nativeButton={false} render={<Link to="/discovery" />}>
								{m.navbar_discovery()}
							</Button>
						}
					/>
				)}

				<div className="flex flex-col">
					{groups.map((group) => (
						<UpcomingDay key={group.day} group={group} />
					))}
				</div>

				<SimplePagination currentPage={page} totalPages={totalPages} isLoading={query.isLoading} onPageChange={actions.setPage} />
			</main>
		</div>
	);
}
