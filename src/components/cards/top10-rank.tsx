/** Server rank over the poster. The card's accessible name carries the same number. */
export function Top10Rank({ rank }: { rank: number }) {
	return (
		<span
			aria-hidden="true"
			className="pointer-events-none absolute top-2 right-2 z-20 text-5xl leading-none font-black text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)] sm:text-6xl"
		>
			{rank}
		</span>
	);
}
