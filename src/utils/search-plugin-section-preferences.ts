import { createStoredPreference } from "./storage-preferences";

/** Whether the plugin-results section of search shows; the stored choice, on unless turned off. */
export const pluginSearchSectionPreference = createStoredPreference<boolean>({
	key: "reelvault.search.pluginSection",
	parse: (raw) => raw !== "off",
	serialize: (enabled) => (enabled ? "on" : "off"),
	defaultValue: true,
});

export function isPluginSearchSectionEnabled(): boolean {
	return pluginSearchSectionPreference.get();
}

export function setPluginSearchSectionEnabled(enabled: boolean): void {
	pluginSearchSectionPreference.set(enabled);
}

/** Drops the stored choice so the section shows by default again. */
export function resetPluginSearchSectionPreference(): void {
	pluginSearchSectionPreference.reset();
}
