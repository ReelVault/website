import type { ComponentProps } from "react";
import { encode } from "uqr";

type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

interface QrSvgProps extends Omit<ComponentProps<"svg">, "value" | "aria-label"> {
	value: string;
	size: number;
	/** Accessible name; the modules themselves are meaningless to a screen reader. */
	label: string;
	level?: ErrorCorrectionLevel;
	marginSize?: number;
	bgColor?: string;
	fgColor?: string;
}

/** One path command per run of dark modules, so the path stays short for dense codes. */
function matrixToPath(data: boolean[][]): string {
	const commands: string[] = [];

	for (let y = 0; y < data.length; y++) {
		const row = data[y] ?? [];
		let runStart = -1;

		for (let x = 0; x < row.length; x++) {
			const isDark = row[x] === true;

			if (isDark && runStart < 0) runStart = x;
			if (!isDark && runStart >= 0) {
				commands.push(`M${runStart} ${y}h${x - runStart}v1H${runStart}z`);
				runStart = -1;
			}
		}

		if (runStart >= 0) commands.push(`M${runStart} ${y}h${row.length - runStart}v1H${runStart}z`);
	}

	return commands.join("");
}

/**
 * QR code as an inline SVG. Same module grid as qrcode.react for the same
 * value and error-correction level (both use the Nayuki encoder with boosted
 * error correction), with `marginSize` quiet-zone modules on every side.
 */
export function QrSvg({ value, size, label, level = "L", marginSize = 0, bgColor = "#FFFFFF", fgColor = "#000000", ...props }: QrSvgProps) {
	const { data } = encode(value, { ecc: level, border: marginSize, boostEcc: true });
	const moduleCount = data.length;

	return (
		<svg height={size} width={size} viewBox={`0 0 ${moduleCount} ${moduleCount}`} role="img" aria-label={label} {...props}>
			<path fill={bgColor} d={`M0,0 h${moduleCount}v${moduleCount}H0z`} shapeRendering="crispEdges" />
			<path fill={fgColor} d={matrixToPath(data)} shapeRendering="crispEdges" />
		</svg>
	);
}

interface QrCodeProps {
	value: string;
	/** What the code is for, read by screen readers in place of the modules. */
	label: string;
	size?: number;
	className?: string;
}

export function QrCode({ value, label, size = 180, className }: QrCodeProps) {
	return (
		<div className={`inline-flex items-center justify-center rounded-2xl bg-white p-3 shadow-md ${className ?? ""}`}>
			<QrSvg value={value} size={size} label={label} level="M" bgColor="#ffffff" fgColor="#09090b" marginSize={1} />
		</div>
	);
}
