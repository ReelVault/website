import { Link, useLocation } from "@tanstack/react-router";
import { Search } from "lucide-react";
import type { MouseEvent } from "react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { GLOBAL_SEARCH_INPUT_ID } from "@/lib/global-search";
import { m } from "@/paraglide/messages";

import { Button } from "../ui/button";
import { Kbd } from "../ui/kbd";

const DESKTOP_SEARCH_QUERY = "(min-width: 1536px)";

/**
 * Search entry point in the navbar. The search lives on its own page; the global
 * Ctrl/Cmd+K shortcut now opens the command palette, which offers a search jump.
 */
export function NavbarSearchGroup() {
	// Boolean selector: this body re-executes only when /search entry flips.
	const isActive = useLocation({ select: (location) => location.pathname === "/search" });
	const isDesktopSearch = useMediaQuery(DESKTOP_SEARCH_QUERY);

	const label = m.components_search_open_shortcut();
	const handleSearchLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (!isActive || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

		event.preventDefault();
		document.getElementById(GLOBAL_SEARCH_INPUT_ID)?.focus();
	};

	return (
		<>
			<Button
				aria-label={label}
				variant="ghost"
				size="icon-lg"
				className="2xl:hidden"
				nativeButton={false}
				render={<Link to="/search" preloadDelay={250} onClick={handleSearchLinkClick} activeOptions={{ includeSearch: false }} />}
			>
				<Search data-icon="inline-start" aria-hidden="true" />
			</Button>
			<div className={isDesktopSearch ? "hidden 2xl:block" : "hidden"}>
				<Button
					aria-label={label}
					variant="field"
					size="lg"
					className="w-64"
					nativeButton={false}
					render={<Link to="/search" preloadDelay={250} onClick={handleSearchLinkClick} activeOptions={{ includeSearch: false }} />}
				>
					<Search aria-hidden="true" />
					<span className="flex-1 text-left">{m.components_navbar_search_catalog()}</span>
					<Kbd>{m.common_shortcut_ctrl_k()}</Kbd>
				</Button>
			</div>
		</>
	);
}
