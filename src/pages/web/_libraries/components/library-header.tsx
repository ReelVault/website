import type { Library, RequireFields } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowDown, ArrowUp, ListOrdered, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useLibraryOrder } from "@/client/hooks/use-library-order";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { applyLibraryOrder, moveLibrary, resetLibraryOrder, setLibraryOrder } from "@/utils/library-order-preferences";

/**
 * Compact library header: kind kicker, the library name as the page's h1, and — when the
 * user has more than one library of this kind — a scrollable row of library tabs. The
 * tabs and the navbar menus share the profile's own order; the server data is untouched.
 */
export function LibraryHeader({
	currentLibrary,
	allLibraries,
}: {
	currentLibrary: RequireFields<Library, "id" | "type" | "name">;
	allLibraries: Array<RequireFields<Library, "id" | "name">>;
}) {
	const isMovies = currentLibrary.type === "movies";
	const { profile } = useCurrentUser();
	const { ids } = useLibraryOrder();
	const [reordering, setReordering] = useState(false);
	const libraries = applyLibraryOrder(ids, allLibraries);

	const commitOrder = (nextIds: string[]) => {
		if (profile) setLibraryOrder(profile.id, nextIds);
	};

	return (
		<PageHeader kicker={isMovies ? m.web_movie_collection() : m.web_series_collection()} title={currentLibrary.name}>
			{allLibraries.length > 1 && (
				<>
					{reordering ? (
						<div className="border-border bg-muted/30 flex flex-col gap-1 rounded-xl border p-2">
							<p className="text-muted-foreground px-1 text-xs font-semibold">{m.settings_library_order_hint()}</p>
							<ol className="flex flex-col">
								{libraries.map((library, index) => (
									<li key={library.id} className="flex min-h-10 items-center gap-2 px-1 text-sm">
										<span className="flex-1 truncate">{library.name}</span>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											disabled={index === 0}
											aria-label={m.settings_library_order_move_up({ library: library.name })}
											onClick={() => commitOrder(moveLibrary(ids, allLibraries, library.id, -1))}
										>
											<ArrowUp aria-hidden="true" />
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											disabled={index === libraries.length - 1}
											aria-label={m.settings_library_order_move_down({ library: library.name })}
											onClick={() => commitOrder(moveLibrary(ids, allLibraries, library.id, 1))}
										>
											<ArrowDown aria-hidden="true" />
										</Button>
									</li>
								))}
							</ol>
							<div className="flex gap-2 pt-1">
								<Button type="button" variant="outline" size="sm" onClick={() => profile && resetLibraryOrder(profile.id)}>
									<RotateCcw className="size-3.5" aria-hidden="true" />
									{m.settings_library_order_reset()}
								</Button>
								<Button type="button" variant="ghost" size="sm" onClick={() => setReordering(false)}>
									{m.common_done()}
								</Button>
							</div>
						</div>
					) : (
						<nav aria-label={m.web_library_switcher_aria()} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
							<ul className="flex w-max gap-2">
								{libraries.map((library) => {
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
					{!reordering && (
						<Button type="button" variant="ghost" size="sm" onClick={() => setReordering(true)}>
							<ListOrdered className="size-3.5" aria-hidden="true" />
							{m.settings_library_order_edit()}
						</Button>
					)}
				</>
			)}
		</PageHeader>
	);
}
