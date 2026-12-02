import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

interface QuickConnectHeaderProps {
	hasUser: boolean;
	/** Matches the wider signed-in hub so the logo and the card share one edge. */
	wide?: boolean;
}

export function QuickConnectHeader({ hasUser, wide = false }: QuickConnectHeaderProps) {
	return (
		<header className={`relative z-10 mb-8 flex w-full items-center justify-between ${wide ? "max-w-5xl" : "max-w-2xl"}`}>
			<Link to="/" className="rounded-md p-1">
				<Logo className="w-44 sm:w-52" />
			</Link>

			{hasUser ? (
				<Link to="/">
					<Button variant="outline" size="sm">
						{m.auth_back_to_home()}
					</Button>
				</Link>
			) : (
				<Link to="/auth/login">
					<Button variant="outline" size="sm">
						{m.auth_password_login()}
					</Button>
				</Link>
			)}
		</header>
	);
}
