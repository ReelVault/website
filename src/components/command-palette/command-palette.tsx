import { useLocation, useNavigate } from "@tanstack/react-router";
import { CornerDownLeft, Search } from "lucide-react";
import { type KeyboardEvent, useEffect, useState, useSyncExternalStore } from "react";

import { useLibrariesQuery } from "@/client/hooks/use-libraries";
import { useLibraryOrder } from "@/client/hooks/use-library-order";
import { useLibraryViewPreferences } from "@/client/hooks/use-library-view-preferences";
import { usePlaybackMutations, usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useHiddenPages } from "@/client/hooks/use-profile-preferences";
import { useViewer } from "@/client/hooks/use-viewer";
import { AppEmptyState } from "@/components/app-states";
import { useVisibleNavbarLinks } from "@/components/navbar/use-navbar-entries";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { detach } from "@/lib/detach";
import { USER_NAV_ITEMS } from "@/pages/user/components/sidebar/user-sidebar-items";
import { m } from "@/paraglide/messages";
import {
	filterPaletteCommands,
	groupPaletteCommands,
	movePaletteSelection,
	type PaletteCommand,
	type PaletteCommandGroup,
} from "@/utils/command-palette";
import { setCommandPaletteOpen } from "@/utils/command-palette-store";
import { filterHiddenPages } from "@/utils/hidden-pages";
import { applyLibraryOrder } from "@/utils/library-order-preferences";
import { getPlayerPaletteCommands, subscribePlayerPaletteCommands } from "@/utils/player-command-bridge";
import { openRandomPick } from "@/utils/random-pick-bridge";
import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

const GROUP_LABELS: Record<PaletteCommandGroup, () => string> = {
	navigation: () => m.settings_command_group_navigation(),
	libraries: () => m.settings_command_group_libraries(),
	search: () => m.settings_command_group_search(),
	discover: () => m.settings_command_group_discover(),
	title: () => m.settings_command_group_title(),
	player: () => m.settings_command_group_player(),
};

const TITLE_ROUTE = /^\/(?:details|player)\/([^/]+)/;
const closePalette = () => setCommandPaletteOpen(false);

interface PaletteLink {
	href: string;
	label: string;
}

interface PaletteLibrary {
	id: string;
	name: string;
}

/** Commands are assembled only from server-provided navigation, libraries and actions. */
function buildPaletteCommands({
	navigate,
	links,
	userLinks,
	libraries,
	defaultType,
	playerCommands,
	mediaFileId,
	setWatchState,
	query,
}: {
	navigate: ReturnType<typeof useNavigate>;
	links: PaletteLink[];
	userLinks: PaletteLink[];
	libraries: Array<{ library: PaletteLibrary; to: "/movies/$id" | "/series/$id" }>;
	defaultType: string | undefined;
	playerCommands: ReturnType<typeof getPlayerPaletteCommands>;
	mediaFileId: string | undefined;
	setWatchState: ReturnType<typeof usePlaybackMutations>["setWatchState"];
	query: string;
}): PaletteCommand[] {
	const goTo = (to: string) => () => {
		closePalette();
		detach(navigate({ to }));
	};
	const goLibrary = (to: "/movies/$id" | "/series/$id", id: string) => () => {
		closePalette();
		detach(navigate({ to, params: { id } }));
	};
	const goSearch = (q?: string) => () => {
		closePalette();
		detach(navigate({ to: "/search", search: (prev) => ({ ...prev, q, page: undefined }) }));
	};

	const commands: PaletteCommand[] = [];

	for (const link of links) {
		commands.push({ id: `nav-${link.href}`, label: link.label, group: "navigation", run: goTo(link.href) });
	}

	for (const link of userLinks) {
		commands.push({ id: `user-${link.href}`, label: link.label, group: "navigation", run: goTo(link.href) });
	}

	for (const { library, to } of libraries) {
		commands.push({
			id: `library-${library.id}`,
			label: m.settings_command_library_jump({ library: library.name }),
			group: "libraries",
			keywords: library.name,
			run: goLibrary(to, library.id),
		});
	}

	let browseTo: "/movies" | "/series" | undefined;
	let browseLabel: string | undefined;
	if (defaultType === "movie") {
		browseTo = "/movies";
		browseLabel = m.settings_command_browse_movies();
	} else if (defaultType === "tv_show") {
		browseTo = "/series";
		browseLabel = m.settings_command_browse_series();
	}

	if (browseTo && browseLabel) {
		commands.push({ id: "library-default-type", label: browseLabel, group: "libraries", run: goTo(browseTo) });
	}

	commands.push({
		id: "discover-random-unwatched",
		label: m.settings_command_random_unwatched(),
		group: "discover",
		keywords: "random losowy roulette",
		run: () => {
			closePalette();
			openRandomPick({ unwatched: true });
		},
	});

	commands.push({ id: "search-catalog", label: m.settings_command_search_catalog(), group: "search", run: goSearch() });
	const trimmedQuery = query.trim();
	if (trimmedQuery !== "") {
		commands.push({
			id: "search-query",
			label: m.settings_command_search_for({ query: trimmedQuery }),
			group: "search",
			keywords: trimmedQuery,
			run: goSearch(trimmedQuery),
		});
	}

	if (mediaFileId) {
		commands.push({
			id: "title-watched",
			label: m.settings_command_mark_watched(),
			group: "title",
			keywords: "watched complete obejrzany ukonczone",
			run: () => {
				closePalette();
				detach(setWatchState({ ids: [mediaFileId], watched: true }));
			},
		});
		commands.push({
			id: "title-unwatched",
			label: m.settings_command_mark_unwatched(),
			group: "title",
			keywords: "unwatched reset nieobejrzany",
			run: () => {
				closePalette();
				detach(setWatchState({ ids: [mediaFileId], watched: false }));
			},
		});
	}

	if (playerCommands) {
		commands.push({
			id: "player-playback",
			label: m.settings_command_toggle_playback(),
			group: "player",
			run: () => {
				closePalette();
				playerCommands.togglePlayback();
			},
		});
		if (playerCommands.hasSubtitles && playerCommands.toggleSubtitles) {
			commands.push({
				id: "player-subtitles",
				label: m.settings_command_toggle_subtitles(),
				group: "player",
				run: () => {
					closePalette();
					playerCommands.toggleSubtitles?.();
				},
			});
		}
	}

	return commands;
}

function PaletteResults({
	results,
	activeIndex,
	librariesLoading,
	onSelect,
	onActivate,
}: {
	results: PaletteCommand[];
	activeIndex: number;
	librariesLoading: boolean;
	onSelect: (index: number) => void;
	onActivate: (command: PaletteCommand) => void;
}) {
	return (
		<div id="command-palette-results" role="listbox" aria-label={m.settings_command_title()} className="max-h-[55svh] overflow-y-auto p-2">
			{results.length === 0 ? (
				<AppEmptyState variant="inline" title={m.settings_command_empty()} />
			) : (
				groupPaletteCommands(results).map(({ group, commands: groupCommands }) => (
					<div key={group} className="mb-2">
						<p className="text-muted-foreground px-3 py-1 text-xs font-semibold">{GROUP_LABELS[group]()}</p>
						{groupCommands.map((command) => {
							const index = results.indexOf(command);
							const active = index === activeIndex;

							return (
								<Button
									key={command.id}
									id={`command-${command.id}`}
									type="button"
									role="option"
									aria-selected={active}
									tabIndex={-1}
									variant={active ? "secondary" : "ghost"}
									className="w-full justify-start"
									onMouseEnter={() => onSelect(index)}
									onClick={() => onActivate(command)}
								>
									<span className="min-w-0 flex-1 truncate text-left">{command.label}</span>
									{active && <CornerDownLeft data-icon="inline-end" aria-hidden="true" />}
								</Button>
							);
						})}
					</div>
				))
			)}
			{librariesLoading && (
				<div className="mb-2" role="status" aria-busy="true">
					<p className="text-muted-foreground px-3 py-1 text-xs font-semibold">{GROUP_LABELS.libraries()}</p>
					<div className="text-muted-foreground flex items-center gap-2 px-3 py-2 text-sm">
						<Spinner aria-hidden="true" />
						<span>{m.components_states_loading()}</span>
					</div>
				</div>
			)}
		</div>
	);
}

/** Commands are assembled only from server-provided navigation, libraries and actions. */
export default function CommandPalette({ open }: { open: boolean }) {
	const navigate = useNavigate();
	const pathname = useLocation({ select: (location) => location.pathname });
	const [query, setQuery] = useState("");
	const [selected, setSelected] = useState(0);
	const { navigation } = useViewer();
	const hiddenPages = useHiddenPages();
	const navbarLinks = useVisibleNavbarLinks();
	const movieLibrariesQuery = useLibrariesQuery("movies");
	const seriesLibrariesQuery = useLibrariesQuery("tv_shows");
	const movieLibraries = movieLibrariesQuery.data?.data ?? [];
	const seriesLibraries = seriesLibrariesQuery.data?.data ?? [];
	const librariesLoading = movieLibrariesQuery.isPending || seriesLibrariesQuery.isPending;
	const { ids: libraryIds } = useLibraryOrder();
	const defaultType = useLibraryViewPreferences().defaultFilters.type;
	const playerCommands = useSyncExternalStore(subscribePlayerPaletteCommands, getPlayerPaletteCommands, () => null);

	const titleMatch = pathname.match(TITLE_ROUTE);
	const titleId = titleMatch?.[1];
	const isPlayer = pathname.startsWith("/player/");
	const suggestion = usePlaybackSuggestion(titleId ?? "", { enabled: Boolean(titleId && !isPlayer) }).data?.suggestion;
	const mediaFileId = isPlayer ? titleId : suggestion?.mediaFileId;
	const { setWatchState } = usePlaybackMutations(titleId);
	const userLinks = filterHiddenPages(USER_NAV_ITEMS, hiddenPages).filter((item) =>
		isNavigationEntryVisible(navigation, "user", item.routeId),
	);
	const libraries = [
		...applyLibraryOrder(libraryIds, movieLibraries).map((library) => ({ library, to: "/movies/$id" as const })),
		...applyLibraryOrder(libraryIds, seriesLibraries).map((library) => ({ library, to: "/series/$id" as const })),
	];

	const commands = buildPaletteCommands({
		navigate,
		links: navbarLinks,
		userLinks,
		libraries,
		defaultType,
		playerCommands,
		mediaFileId,
		setWatchState,
		query,
	});
	const results = filterPaletteCommands(commands, query);
	const activeIndex = Math.min(selected, Math.max(0, results.length - 1));
	const activeCommandId = results[activeIndex]?.id;

	// Arrow navigation only moves the index; keep the active option inside the scrollable list.
	useEffect(() => {
		if (!activeCommandId) return;
		document.getElementById(`command-${activeCommandId}`)?.scrollIntoView({ block: "nearest" });
	}, [activeCommandId]);

	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "ArrowDown") {
			event.preventDefault();
			setSelected(movePaletteSelection(activeIndex, results.length, 1));
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setSelected(movePaletteSelection(activeIndex, results.length, -1));
		} else if (event.key === "Enter") {
			event.preventDefault();
			results[activeIndex]?.run();
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) closePalette();
			}}
		>
			<DialogContent size="lg" showCloseButton={false}>
				<DialogTitle className="sr-only">{m.settings_command_title()}</DialogTitle>
				<DialogDescription className="sr-only">{m.settings_command_hint()}</DialogDescription>
				<div className="border-border flex items-center gap-2 border-b px-4">
					<Search className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
					<Input
						autoFocus
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setSelected(0);
						}}
						onKeyDown={onKeyDown}
						placeholder={m.settings_command_placeholder()}
						aria-label={m.settings_command_placeholder()}
						role="combobox"
						aria-expanded="true"
						aria-controls="command-palette-results"
						aria-activedescendant={results[activeIndex] ? `command-${results[activeIndex].id}` : undefined}
					/>
					<Kbd>{m.settings_command_escape()}</Kbd>
				</div>
				<PaletteResults
					results={results}
					activeIndex={activeIndex}
					librariesLoading={librariesLoading && query.trim() === ""}
					onSelect={setSelected}
					onActivate={(command) => command.run()}
				/>
			</DialogContent>
		</Dialog>
	);
}
