import type { ReactNode } from "react";

/** Bar pinned under the navbar while the page scrolls (library filters, search field). */
export function PageToolbar({ children }: { children: ReactNode }) {
	return (
		<div className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-(--sticky-top) z-(--z-toolbar) border-b backdrop-blur-xl backdrop-saturate-150">
			<div className="cinema-canvas flex flex-col gap-2.5 py-3">{children}</div>
		</div>
	);
}
