const PLUGIN_SEARCH_SECTION_KEY = "reelvault.search.pluginSection";

/** Whether the plugin-results section of search shows; the stored choice, on unless turned off. */
export function isPluginSearchSectionEnabled(): boolean {
	try {
		return localStorage.getItem(PLUGIN_SEARCH_SECTION_KEY) !== "off";
	} catch {
		return true;
	}
}

export function setPluginSearchSectionEnabled(enabled: boolean): void {
	try {
		localStorage.setItem(PLUGIN_SEARCH_SECTION_KEY, enabled ? "on" : "off");
	} catch {
		// Persisting the preference is best-effort.
	}
}

/** Drops the stored choice so the section shows by default again. */
export function resetPluginSearchSectionPreference(): void {
	try {
		localStorage.removeItem(PLUGIN_SEARCH_SECTION_KEY);
	} catch {
		// Browser storage is best-effort (private mode / disabled storage).
	}
}
