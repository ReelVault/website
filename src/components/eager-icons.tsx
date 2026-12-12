// Inline copies of the lucide icons used by the eager startup graph (same
// paths, same 24x24 stroke defaults), following route-screen-icons.tsx.
// Importing them from lucide-react pulled the whole createLucideIcon chunk
// into first paint just for these banners, error screens and the spinner.
// Decorative glyphs are aria-hidden by default (like route-screen-icons);
// the spinner overrides it because it carries role="status" + aria-label.
import type { SVGProps } from "react";

function EagerIcon({ children, ...props }: SVGProps<SVGSVGElement>) {
	return (
		<svg
			aria-hidden="true"
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			{...props}
		>
			{children}
		</svg>
	);
}

export function XIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<EagerIcon {...props}>
			<path d="M18 6 6 18" />
			<path d="m6 6 12 12" />
		</EagerIcon>
	);
}

export function WifiOffIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<EagerIcon {...props}>
			<path d="M12 20h.01" />
			<path d="M8.5 16.429a5 5 0 0 1 7 0" />
			<path d="M5 12.859a10 10 0 0 1 5.17-2.69" />
			<path d="M19 12.859a10 10 0 0 0-2.007-1.523" />
			<path d="M2 8.82a15 15 0 0 1 4.177-2.643" />
			<path d="M22 8.82a15 15 0 0 0-11.288-3.764" />
			<path d="m2 2 20 20" />
		</EagerIcon>
	);
}

export function ShieldOffIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<EagerIcon {...props}>
			<path d="m2 2 20 20" />
			<path d="M5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94a1 1 0 0 0 .67.01c2.35-.82 4.48-1.97 5.9-3.71" />
			<path d="M9.309 3.652A12.252 12.252 0 0 0 11.24 2.28a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7a9.784 9.784 0 0 1-.08 1.264" />
		</EagerIcon>
	);
}

export function CircleAlertIcon(props: SVGProps<SVGSVGElement>) {
	return (
		<EagerIcon {...props}>
			<circle cx="12" cy="12" r="10" />
			<line x1="12" x2="12" y1="8" y2="12" />
			<line x1="12" x2="12.01" y1="16" y2="16" />
		</EagerIcon>
	);
}

export function Loader2Icon(props: SVGProps<SVGSVGElement>) {
	return (
		<EagerIcon {...props}>
			<path d="M21 12a9 9 0 1 1-6.219-8.56" />
		</EagerIcon>
	);
}
