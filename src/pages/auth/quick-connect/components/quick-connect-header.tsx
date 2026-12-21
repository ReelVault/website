import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button-variants";
import { m } from "@/paraglide/messages";

interface QuickConnectHeaderProps {
	hasUser: boolean;
	/** The sign-in page returns to its password step in place, so its back control is a button, not a link. */
	onBack?: () => void;
}

/** Back link on the left, the logo centered, and an empty column of the same width on the right. */
export function QuickConnectHeader({ hasUser, onBack }: QuickConnectHeaderProps) {
	const back: { to: "/" | "/auth/login"; label: string } = hasUser
		? { to: "/", label: m.auth_back_to_home() }
		: { to: "/auth/login", label: m.auth_back_to_login() };
	const backClassName = buttonVariants({ variant: "ghost", size: "sm", className: "justify-self-start" });
	const backContent = (
		<>
			<ArrowLeft aria-hidden="true" />
			<span className="hidden sm:inline">{m.common_back()}</span>
		</>
	);

	return (
		<header className="relative z-10 mx-auto mb-6 grid w-full max-w-3xl grid-cols-[1fr_auto_1fr] items-center">
			{onBack === undefined ? (
				<Link to={back.to} aria-label={back.label} className={backClassName}>
					{backContent}
				</Link>
			) : (
				<button type="button" aria-label={m.auth_back_to_password_login()} className={backClassName} onClick={onBack}>
					{backContent}
				</button>
			)}

			<Link to="/" className="rounded-md p-1">
				<Logo className="w-44 sm:w-52" />
			</Link>

			<div aria-hidden="true" />
		</header>
	);
}
