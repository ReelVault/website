import { m } from "@/paraglide/messages";

export type MessageParams = Record<string, string | number | boolean | null | undefined>;
export type CatalogMessage = (inputs?: MessageParams) => string | null;

/**
 * True when every named parameter is present. A message that needs parameters returns null without them,
 * so the caller's fallback shows instead of a sentence with blanks.
 */
export function hasParams(inputs: MessageParams | undefined, names: readonly string[]): inputs is MessageParams {
	return inputs !== undefined && names.every((name) => inputs[name] !== undefined && inputs[name] !== null);
}

/** The small catalog shared by the full error translator and the live-activity section. */
export const liveActivityMessages: Record<string, CatalogMessage> = {
	admin_live_active_streams: (inputs) =>
		hasParams(inputs, ["viewers"]) ? m.admin_live_active_streams({ viewers: String(inputs.viewers) }) : null,
	admin_live_no_streams: () => m.admin_live_no_streams(),
	// Reasons a playback session can end with (the server's stream reason codes, hyphens normalized).
	inactivity_timeout: () => m.admin_live_end_reason_inactivity_timeout(),
	reservation_deadline: () => m.admin_live_end_reason_reservation_deadline(),
	shutdown: () => m.admin_live_end_reason_shutdown(),
	client_release: () => m.admin_live_end_reason_client_release(),
	client_release_all: () => m.admin_live_end_reason_client_release_all(),
	superseded_by_same_title: () => m.admin_live_end_reason_superseded(),
	admin_terminated: () => m.admin_live_end_reason_admin_terminated(),
};

/**
 * Runtime lookup for the codes the live-activity view receives: maintenance warnings and
 * ended-session reasons. Unknown codes fall back to the raw code, as in the full catalog.
 */
export function translateLiveActivityKey(code: string, params?: MessageParams): string {
	const normalizedCode = code.replace(/[.-]/g, "_").toLowerCase();

	return liveActivityMessages[normalizedCode]?.(params) ?? code;
}
