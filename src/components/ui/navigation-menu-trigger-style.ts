import { cva } from "class-variance-authority";

// Matches the app navbar entries: muted idle text, primary tint on the current page (aria-current).
export const navigationMenuTriggerStyle = cva(
	"group/navigation-menu-trigger text-foreground/80 hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring data-popup-open:bg-muted/60 data-popup-open:text-foreground aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary inline-flex min-h-11 w-max items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50 2xl:px-3",
);
