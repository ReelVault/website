/** Programmatic scrolling honors the user's reduced-motion preference, like the CSS resets do. */
export function getScrollBehavior(): ScrollBehavior {
	if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "smooth";

	return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
