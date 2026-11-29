import { useMediaQuery } from "./use-media-query";

const MOBILE_QUERY = "(max-width: 767px)";
// Tailwind's `lg`: below it the admin sidebar becomes a sheet, so tablets keep the full content width.
const NARROW_LAYOUT_QUERY = "(max-width: 1023px)";

export function useIsMobile(): boolean {
	return useMediaQuery(MOBILE_QUERY);
}

/** True below 1024 px, where the admin sidebar is a sheet instead of a fixed column. */
export function useIsNarrowLayout(): boolean {
	return useMediaQuery(NARROW_LAYOUT_QUERY);
}
