import { cn } from "cn";

/**
 * Outlined rank numeral beside a poster, sized in container units of its row cell (`@container`).
 * Digits are right-aligned in a box that runs a little past the poster's left edge: wider for
 * "10", which needs the room, narrower for one digit. The poster paints above the numeral.
 * Poppins 900 digits are ~0.74em tall and the baseline sits 0.15em above the line box bottom,
 * hence the translate that puts the baseline on the poster's bottom edge.
 */
export function Top10Rank({ rank }: { rank: number }) {
	const width = rank >= 10 ? "w-[63cqw] sm:w-[68cqw]" : "w-[56cqw] sm:w-[64cqw]";

	return (
		<span
			aria-hidden="true"
			className={cn(
				"pointer-events-none absolute top-0 left-0 flex h-[72cqw] translate-y-[0.15em] flex-col items-end justify-end text-[58cqw] leading-none font-black whitespace-nowrap text-transparent [-webkit-text-stroke:1px_color-mix(in_oklab,var(--foreground)_70%,transparent)] group-focus-within/rank:[-webkit-text-stroke-color:var(--primary)] group-hover/rank:[-webkit-text-stroke-color:var(--primary)] sm:h-[60cqw] sm:text-[61cqw] sm:[-webkit-text-stroke-width:1.5px]",
				width,
			)}
		>
			{rank}
		</span>
	);
}
