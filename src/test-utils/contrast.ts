export type Oklch = [number, number, number];
export type Rgb = [number, number, number];

/** Returns the body of a top-level CSS rule for `selector` (dot selectors spaced as in globals.css). */
export function cssRuleBlock(css: string, selector: string): string {
	const match = new RegExp(`^${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`, "m").exec(css);
	if (!match?.[1]) throw new Error(`missing ${selector} block in stylesheet`);

	return match[1];
}

const OKLCH_TOKEN_PATTERN = /--([\w-]+):\s*oklch\(([^)]+)\)/g;
const WHITESPACE_PATTERN = /\s+/;

export function parseOklchTokens(block: string): Map<string, Oklch> {
	const tokens = new Map<string, Oklch>();
	for (const match of block.matchAll(OKLCH_TOKEN_PATTERN)) {
		const [lightness, chroma, hue] = (match[2] ?? "").trim().split(WHITESPACE_PATTERN).map(Number);
		if (lightness !== undefined && chroma !== undefined && hue !== undefined) tokens.set(match[1] ?? "", [lightness, chroma, hue]);
	}

	return tokens;
}

const clampChannel = (channel: number) => Math.min(1, Math.max(0, channel));
const linearizeChannel = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const encodeChannel = (channel: number) => (channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055);

/** Converts Oklch to gamma-encoded sRGB components in the 0..1 range. */
export function oklchToSrgb([lightness, chroma, hue]: Oklch): Rgb {
	const radians = (hue * Math.PI) / 180;
	const a = chroma * Math.cos(radians);
	const b = chroma * Math.sin(radians);
	const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

	return [
		encodeChannel(clampChannel(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short)),
		encodeChannel(clampChannel(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short)),
		encodeChannel(clampChannel(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short)),
	];
}

export function relativeLuminance([red, green, blue]: Rgb): number {
	return 0.2126 * linearizeChannel(red) + 0.7152 * linearizeChannel(green) + 0.0722 * linearizeChannel(blue);
}

export function contrastRatio(first: Rgb, second: Rgb): number {
	const high = Math.max(relativeLuminance(first), relativeLuminance(second));
	const low = Math.min(relativeLuminance(first), relativeLuminance(second));

	return (high + 0.05) / (low + 0.05);
}

/** Alpha compositing in sRGB, the way the browser paints the translucent tint. */
export function compositeOver(foreground: Rgb, background: Rgb, alpha: number): Rgb {
	return [
		foreground[0] * alpha + background[0] * (1 - alpha),
		foreground[1] * alpha + background[1] * (1 - alpha),
		foreground[2] * alpha + background[2] * (1 - alpha),
	];
}
