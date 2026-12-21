import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { compositeOver, contrastRatio, cssRuleBlock, type Oklch, oklchToSrgb, parseOklchTokens, type Rgb } from "@/test-utils/contrast";

/**
 * Text-colour tokens must reach WCAG AA (4.5:1) on the page background and on
 * their own 10% tint, and solid accent pairs must keep their foreground
 * readable in both themes. Values are read from the real stylesheet.
 */

const GLOBALS_CSS = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
const LIGHT = parseOklchTokens(cssRuleBlock(GLOBALS_CSS, ":root"));
const DARK = new Map([...LIGHT, ...parseOklchTokens(cssRuleBlock(GLOBALS_CSS, ".dark"))]);
const THEMES = { light: LIGHT, dark: DARK } as const;
const TEXT_TOKENS = ["primary", "success", "warning", "info", "destructive", "muted-foreground"] as const;
const SOLID_TOKENS = ["primary", "success", "warning", "info", "destructive"] as const;
const NON_TEXT_SURFACES = ["background", "card", "muted"] as const;
const ACCENT_TOKENS = {
	blue: ["info", "info-foreground"],
	amber: ["warning", "warning-foreground"],
	rose: ["destructive", "destructive-foreground"],
} as const;

function token(tokens: ReadonlyMap<string, Oklch>, name: string): Oklch {
	const value = tokens.get(name);
	if (!value) throw new Error(`missing --${name}`);

	return value;
}

function rgb(tokens: ReadonlyMap<string, Oklch>, name: string) {
	return oklchToSrgb(token(tokens, name));
}

describe("theme token contrast", () => {
	for (const theme of ["light", "dark"] as const) {
		const tokens = THEMES[theme];

		for (const name of TEXT_TOKENS) {
			test(`${theme} ${name} text reaches AA on the background and its 10% tint`, () => {
				const foreground = rgb(tokens, name);
				const background = rgb(tokens, "background");
				const tint = compositeOver(foreground, background, 0.1);

				expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
				expect(contrastRatio(foreground, tint)).toBeGreaterThanOrEqual(4.5);
			});
		}

		for (const name of SOLID_TOKENS) {
			test(`${theme} ${name}-foreground reaches AA on solid ${name}`, () => {
				expect(contrastRatio(rgb(tokens, `${name}-foreground`), rgb(tokens, name))).toBeGreaterThanOrEqual(4.5);
			});
		}
	}

	for (const theme of ["light", "dark"] as const) {
		const tokens = THEMES[theme];

		for (const surface of NON_TEXT_SURFACES) {
			test(`${theme} input border reaches 3:1 on ${surface}`, () => {
				expect(contrastRatio(rgb(tokens, "input"), rgb(tokens, surface))).toBeGreaterThanOrEqual(3);
			});
		}
	}

	for (const accent of ["blue", "amber", "rose"] as const) {
		const [backgroundToken, foregroundToken] = ACCENT_TOKENS[accent];

		for (const theme of ["light", "dark"] as const) {
			test(`${theme} ${accent} accent keeps its button text at AA`, () => {
				const tokens = THEMES[theme];
				expect(contrastRatio(rgb(tokens, foregroundToken), rgb(tokens, backgroundToken))).toBeGreaterThanOrEqual(4.5);
			});
		}
	}
});

describe("contrast helper known WCAG vectors", () => {
	test("black on white is 21:1 and the AA threshold sits near #767676", () => {
		const black: Rgb = [0, 0, 0];
		const white: Rgb = [1, 1, 1];
		expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
		expect(contrastRatio([118 / 255, 118 / 255, 118 / 255], white)).toBeCloseTo(4.54, 2);
	});
});
