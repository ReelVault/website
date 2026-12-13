import { m } from "@/paraglide/messages";

/** First focusable element of the app layouts: moves keyboard focus past the navigation to the page's `main` landmark. */
export function SkipLink() {
	return (
		<a
			href="#main-content"
			className="bg-background text-foreground ring-primary sr-only z-50 rounded-md px-4 py-2 text-sm font-medium shadow-lg ring-2 outline-none focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
		>
			{m.common_skip_to_main_content()}
		</a>
	);
}
