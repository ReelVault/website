import type { LibraryType } from "@reelvault/sdk";
import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import type { ReactNode } from "react";

import { useLibrariesQuery } from "@/client/hooks/use-libraries";
import { useLibraryOrder } from "@/client/hooks/use-library-order";
import { LibraryIcon } from "@/components/library-icon";
import { LibraryImage } from "@/components/library-image";
import { Button } from "@/components/ui/button";
import {
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { navigationMenuTriggerStyle } from "@/components/ui/navigation-menu-trigger-style";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { LIBRARY_DETAIL_ROUTES, LIBRARY_SECTION_PATHS } from "@/utils/library-kind";
import { applyLibraryOrder } from "@/utils/library-order-preferences";

import type { NavbarEntry } from "./use-navbar-entries";

const MENU_HEADINGS = {
	movies: () => m.web_nav_movie_libraries(),
	tv_shows: () => m.web_nav_series_libraries(),
	local_videos: () => m.web_nav_local_video_libraries(),
} as const satisfies Record<LibraryType, () => string>;

const QUICK_ACCESS = [
	{
		key: "in-progress",
		search: { watched: "in_progress" },
		title: () => m.web_nav_quick_in_progress(),
		description: () => m.web_nav_quick_in_progress_desc(),
	},
	{
		key: "recent",
		search: { sortBy: "recentlyAdded", sortOrder: "desc" },
		title: () => m.web_nav_quick_recent(),
		description: () => m.web_nav_quick_recent_desc(),
	},
	{
		key: "unwatched",
		search: { watched: "unwatched" },
		title: () => m.web_nav_quick_unwatched(),
		description: () => m.web_nav_quick_unwatched_desc(),
	},
	{
		key: "popular",
		search: { sortBy: "popularity", sortOrder: "desc" },
		title: () => m.web_nav_quick_popular(),
		description: () => m.web_nav_quick_popular_desc(),
	},
] as const;

/** The library's uploaded artwork when it has one; otherwise its icon. */
function LibraryMark({
	library,
	tileClassName,
	iconClassName,
	width,
}: {
	library: Pick<LibraryWithRelations, "id" | "name" | "imageId" | "type" | "icon">;
	tileClassName: string;
	iconClassName: string;
	width: number;
}) {
	if (library.imageId) {
		return <LibraryImage name={library.name} imageId={library.imageId} className={tileClassName} width={width} />;
	}

	return (
		<span
			aria-hidden="true"
			className={cn(
				"bg-muted/40 border-border text-primary flex shrink-0 items-center justify-center overflow-hidden border",
				tileClassName,
			)}
		>
			<LibraryIcon library={library} className={iconClassName} />
		</span>
	);
}

/**
 * Hover panel of one catalog entry: that type's libraries on the left, and on the right
 * filter shortcuts into the open library (or the first one). Mounts only while open, so the query is lazy.
 */
function LibraryMenuPanel({ type }: { type: LibraryType }) {
	const { data, isPending, isError, refetch } = useLibrariesQuery(type);
	const pathname = useLocation({ select: (location) => location.pathname });
	const { ids } = useLibraryOrder();
	const libraries = applyLibraryOrder(ids, data?.data ?? []);
	const detailTo = LIBRARY_DETAIL_ROUTES[type];
	const openLibrary = libraries.find((library) => pathname === `${LIBRARY_SECTION_PATHS[type]}/${library.id}`);
	const target = openLibrary ?? libraries[0];

	let librariesList: ReactNode;
	if (isPending) {
		librariesList = (
			<div className="flex flex-col gap-1 px-1" aria-busy="true">
				<Skeleton className="h-14 w-full" />
				<Skeleton className="h-14 w-full" />
			</div>
		);
	} else if (isError && data === undefined) {
		librariesList = (
			<div className="flex flex-col items-start gap-2 px-2 py-1">
				<p className="text-destructive text-sm">{m.setup_libraries_failed_to_load()}</p>
				<Button type="button" variant="outline" size="sm" onClick={() => detach(refetch())}>
					{m.common_try_again()}
				</Button>
			</div>
		);
	} else if (libraries.length === 0) {
		librariesList = (
			<div className="flex flex-col gap-1 px-2 py-1">
				<p className="text-muted-foreground text-sm">{m.web_no_libraries()}</p>
				<p className="text-muted-foreground/80 text-xs">{m.web_add_library_first()}</p>
			</div>
		);
	} else {
		librariesList = (
			<ul className="flex flex-col gap-0.5">
				{libraries.map((library) => {
					const isOpen = library.id === openLibrary?.id;

					return (
						<li key={library.id}>
							<NavigationMenuLink
								render={<Link to={detailTo} params={{ id: library.id }} preloadDelay={250} aria-current={isOpen ? "page" : undefined} />}
							>
								<LibraryMark library={library} tileClassName="size-10 rounded-lg" iconClassName="size-5" width={96} />
								<span className="min-w-0 flex-1 truncate text-base font-semibold">{library.name}</span>
								{isOpen && <span className="text-primary text-xs font-semibold">{m.web_nav_library_open()}</span>}
							</NavigationMenuLink>
						</li>
					);
				})}
			</ul>
		);
	}

	return (
		<div className="grid w-[40rem] grid-cols-[1fr_15rem] gap-2 p-1">
			<div className="flex flex-col gap-1 py-1">
				<p className="text-muted-foreground px-2 pb-1 text-xs font-semibold">{MENU_HEADINGS[type]()}</p>
				{librariesList}
			</div>

			{target && (
				<div className="bg-muted/30 border-border/70 flex flex-col gap-1 rounded-lg border p-2">
					<p className="text-muted-foreground px-2 pt-1 text-xs font-semibold">{m.web_nav_quick_access()}</p>
					<p className="text-muted-foreground/80 truncate px-2 pb-1 text-xs">{m.web_nav_quick_access_scope({ library: target.name })}</p>
					<ul className="flex flex-col gap-0.5">
						{QUICK_ACCESS.map((item) => (
							<li key={item.key}>
								<NavigationMenuLink
									render={
										<Link
											to={detailTo}
											params={{ id: target.id }}
											preloadDelay={250}
											search={item.search}
											// A fresh marker on every click remounts the library filters, even on the open library.
											state={(prev) => ({ ...prev, libraryPreset: `${item.key}:${Date.now()}` })}
										/>
									}
								>
									<span className="flex min-w-0 flex-col">
										<span className="font-semibold">{item.title()}</span>
										<span className="text-muted-foreground truncate text-xs">{item.description()}</span>
									</span>
								</NavigationMenuLink>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	);
}

/**
 * Desktop (xl) navbar row. Catalog entries ("Movies", "Series") open a hover panel with
 * that type's libraries; clicking the entry itself still navigates to the first library.
 */
export function NavbarLibraryMenu({ entries }: { entries: NavbarEntry[] }) {
	return (
		<NavigationMenu className="ml-8 hidden xl:flex" align="start">
			<NavigationMenuList>
				{entries.map(({ href, label, Icon, libraryType }) => (
					<NavigationMenuItem key={href}>
						{libraryType ? (
							<>
								<NavigationMenuTrigger
									nativeButton={false}
									render={<Link to={href} preloadDelay={250} activeOptions={{ includeSearch: false }} />}
								>
									<Icon aria-hidden="true" />
									{label}
								</NavigationMenuTrigger>
								<NavigationMenuContent>
									<LibraryMenuPanel type={libraryType} />
								</NavigationMenuContent>
							</>
						) : (
							<Link to={href} preloadDelay={250} activeOptions={{ includeSearch: false }} className={navigationMenuTriggerStyle()}>
								<Icon aria-hidden="true" />
								{label}
							</Link>
						)}
					</NavigationMenuItem>
				))}
			</NavigationMenuList>
		</NavigationMenu>
	);
}

/** Mobile sheet: the libraries of one type, indented under their section entry. */
export function NavbarSheetLibraries({ type, onNavigate }: { type: LibraryType; onNavigate: () => void }) {
	const { data } = useLibrariesQuery(type);
	const { ids } = useLibraryOrder();
	const libraries = applyLibraryOrder(ids, data?.data ?? []);
	const detailTo = LIBRARY_DETAIL_ROUTES[type];

	if (libraries.length < 2) return null;

	return (
		<ul className="border-border ml-5 flex flex-col gap-0.5 border-l pl-3">
			{libraries.map((library) => (
				<li key={library.id}>
					<Link
						to={detailTo}
						params={{ id: library.id }}
						preloadDelay={250}
						onClick={onNavigate}
						className="text-muted-foreground hover:text-foreground flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm"
						activeProps={{ className: "text-primary font-medium" }}
					>
						<LibraryMark library={library} tileClassName="size-6 rounded-md" iconClassName="size-3.5" width={48} />
						{library.name}
					</Link>
				</li>
			))}
		</ul>
	);
}
