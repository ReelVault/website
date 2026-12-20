import { DecorAnchor } from "@/components/decor/decor-anchor";
import { Logo } from "@/components/logo";
import { m } from "@/paraglide/messages";
import { currentYear } from "@/utils/date-utils";

export function AppFooter() {
	const year = currentYear();

	return (
		<footer className="bg-background relative mt-24 overflow-hidden pt-12 pb-24 md:pb-16">
			<DecorAnchor name="footer" />
			<div className="via-primary/20 absolute top-0 left-1/2 h-px w-1/3 -translate-x-1/2 bg-linear-to-r from-transparent to-transparent" />
			<div className="cinema-shell z-10 flex flex-col items-center gap-6">
				<div className="opacity-40">
					<Logo className="h-6 w-auto grayscale" />
				</div>

				<div className="flex flex-col items-center gap-2">
					<p className="text-muted-foreground text-xs font-semibold">{m.web_footer_tagline()}</p>
					<p className="text-muted-foreground text-xs">{m.web_footer_copyright({ year })}</p>
				</div>
			</div>

			{/* Decorative wordmark: hidden from assistive tech (it used to be a second h1 on every page). */}
			<div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 w-full -translate-x-1/2 text-center">
				<p className="text-foreground/5 translate-y-1/2 text-[18vw] leading-none font-black tracking-tighter uppercase select-none">
					{m.web_footer_brand_watermark()}
				</p>
			</div>
		</footer>
	);
}
