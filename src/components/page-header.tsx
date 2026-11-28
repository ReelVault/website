import type { ReactNode } from "react";

/** Catalog page header: a kicker line, the page's h1, and optional content below (library tabs, filters). */
export function PageHeader({ kicker, title, children }: { kicker: ReactNode; title: string; children?: ReactNode }) {
	return (
		<header className="cinema-shell flex flex-col gap-5 pb-6">
			<div className="flex flex-col gap-2">
				<p className="cinema-kicker">{kicker}</p>
				<h1 className="cinema-title">{title}</h1>
			</div>
			{children}
		</header>
	);
}
