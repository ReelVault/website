import type { ReactNode } from "react";

/** Icon, title and one-line hint at the top of a quick-connect option. */
export function QuickConnectOptionHeader({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
	return (
		<div className="flex items-start gap-4">
			<div className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-xl">{icon}</div>
			<div className="flex min-w-0 flex-col gap-1.5">
				<h2 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
				<p className="text-muted-foreground text-base leading-relaxed">{hint}</p>
			</div>
		</div>
	);
}
