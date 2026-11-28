import type { Library, RequireFields } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { PageHeader } from "@/components/page-header";
import { m } from "@/paraglide/messages";

/**
 * Compact library header: kind kicker, the library name as the page's h1, and — when the
 * user has more than one library of this kind — a scrollable row of library tabs.
 */
export function LibraryHeader({
	currentLibrary,
	allLibraries,
}: {
	currentLibrary: RequireFields<Library, "id" | "type" | "name">;
	allLibraries: Array<RequireFields<Library, "id" | "name">>;
}) {
	const isMovies = currentLibrary.type === "movies";

	return (
		<PageHeader kicker={isMovies ? m.web_movie_collection() : m.web_series_collection()} title={currentLibrary.name}>
			{allLibraries.length > 1 && (
				<nav aria-label={m.web_library_switcher_aria()} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
					<ul className="flex w-max gap-2">
						{allLibraries.map((library) => {
							const isCurrent = library.id === currentLibrary.id;

							return (
								<li key={library.id}>
									<Link
										to={isMovies ? "/movies/$id" : "/series/$id"}
										params={{ id: library.id }}
										aria-current={isCurrent ? "page" : undefined}
										className={cn(
											"focus-visible:ring-ring flex min-h-10 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3",
											isCurrent
												? "bg-foreground text-background border-foreground"
												: "text-muted-foreground hover:text-foreground hover:border-foreground/40 border-border",
										)}
									>
										{library.name}
									</Link>
								</li>
							);
						})}
					</ul>
				</nav>
			)}
		</PageHeader>
	);
}
