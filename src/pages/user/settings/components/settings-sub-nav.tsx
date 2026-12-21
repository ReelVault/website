import { Link } from "@tanstack/react-router";

import { m } from "@/paraglide/messages";

import { matchesUserSettingsSection, userSettingsSections } from "../settings-sections";

/** Section links for the settings pages. The search narrows the list; the active page is marked by the router. */
export function SettingsSubNav({ query }: { query: string }) {
	const sections = userSettingsSections().filter((section) => matchesUserSettingsSection(section, query));

	if (sections.length === 0) {
		return <p className="text-muted-foreground text-sm">{m.user_settings_search_empty_desc()}</p>;
	}

	return (
		<nav aria-label={m.user_settings_sections_nav()} className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap">
			{sections.map((section) => (
				<Link
					key={section.id}
					to={section.to}
					preloadDelay={250}
					className="text-muted-foreground hover:bg-muted/60 hover:text-foreground flex min-h-10 items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
					activeProps={{ className: "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary" }}
				>
					{section.label}
				</Link>
			))}
		</nav>
	);
}
