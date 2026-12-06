/**
 * Outlined rank numeral for a Top 10 cell. The cell is a 148 x 150 box and the poster takes
 * x 48 to 148 (100 wide, 150 tall, 2:3). The numeral's baseline is y 150, the poster's bottom
 * edge, so the numeral's bottom lines up with the poster in any font. The numeral is an SVG so
 * the outline is an antialiased stroke.
 * Its end sits a few units under the poster's left edge (x 58 for one digit, 56 for two), so the
 * poster covers the numeral's right side; two digits are 54 units, so "10" stays inside the cell.
 */
export function Top10Rank({ rank }: { rank: number }) {
	const twoDigits = rank >= 10;

	return (
		<svg
			aria-hidden="true"
			focusable="false"
			viewBox="0 0 148 150"
			className="text-foreground/70 group-focus-within/rank:text-primary group-hover/rank:text-primary pointer-events-none absolute top-0 left-0 w-full overflow-visible font-black transition-colors"
		>
			<text
				x={twoDigits ? 56 : 58}
				y={150}
				textAnchor="end"
				fontSize={twoDigits ? 54 : 72}
				fill="none"
				stroke="currentColor"
				strokeWidth={0.8}
				textRendering="geometricPrecision"
			>
				{rank}
			</text>
		</svg>
	);
}
