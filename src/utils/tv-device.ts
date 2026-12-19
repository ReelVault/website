/**
 * TV / set-top-box detection from the user agent. Conservative on purpose —
 * only platforms that consume the standard web build as a TV UI: Samsung Tizen,
 * LG webOS, Android/Google TV, Amazon Fire TV and generic HbbTV stacks are
 * best-effort TV targets (owner decision V-117 30-F-03), not part of the release
 * browser matrix. Used to enable spatial (D-pad) navigation and the 10-foot
 * styling on `<html data-tv>`.
 */
const TV_UA_PATTERN = /SMART-TV|SMARTTV|Tizen|Web0S|webOS|NetCast|Android TV|GoogleTV|Fire TV|\bAFT[ABMS]|HbbTV|PhilipsTV|Viera|BRAVIA/i;

export function isTvDevice(): boolean {
	if (typeof navigator === "undefined") return false;

	return TV_UA_PATTERN.test(navigator.userAgent);
}
