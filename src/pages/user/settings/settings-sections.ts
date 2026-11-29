import { m } from "@/paraglide/messages";

export type UserSettingsSectionId = "profile" | "general" | "playback" | "danger";

export interface UserSettingsSection {
	id: UserSettingsSectionId;
	label: string;
	keywords: string;
}

/** Translated labels and keywords are the only searchable text — no DOM scraping. */
export function userSettingsSections(): readonly UserSettingsSection[] {
	return [
		{ id: "profile", label: m.user_settings_section_profile(), keywords: m.user_settings_section_profile_keywords() },
		{ id: "general", label: m.user_settings_section_general(), keywords: m.user_settings_section_general_keywords() },
		{ id: "playback", label: m.user_settings_section_playback(), keywords: m.user_settings_section_playback_keywords() },
		{ id: "danger", label: m.user_settings_section_danger(), keywords: m.user_settings_section_danger_keywords() },
	];
}

export function matchesUserSettingsSection(section: UserSettingsSection, query: string): boolean {
	const normalized = query.trim().toLowerCase();
	if (normalized === "") return true;

	return [section.label, section.keywords].some((text) => text.toLowerCase().includes(normalized));
}
