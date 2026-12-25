import { cva } from "class-variance-authority";

export const tabsListVariants = cva(
	"group/tabs-list text-muted-foreground inline-flex w-fit items-center justify-center rounded-lg p-[3px] group-data-horizontal/tabs:h-12 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none sm:group-data-horizontal/tabs:h-8",
	{
		variants: {
			variant: {
				default: "bg-muted",
				line: "gap-1 bg-transparent",
				// Bordered inset panel (worker navigation): triggers take the semibold label style below.
				boxed: "border-border/60 bg-muted/40 rounded-xl border p-1.5",
			},
			// Large bar: a 48 px segmented row (worker tabs, 56 px on phones). A vertical list (settings) becomes a scrolling 48 px row below lg.
			size: {
				default: "",
				lg: "group-data-horizontal/tabs:h-14 max-lg:group-data-vertical/tabs:h-12 max-lg:group-data-vertical/tabs:flex-row max-lg:group-data-vertical/tabs:overflow-x-auto sm:group-data-horizontal/tabs:h-12",
				// Content-driven height for lists whose labels wrap.
				auto: "group-data-horizontal/tabs:h-auto sm:group-data-horizontal/tabs:h-auto",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);
