import type { ReactNode } from "react";

import { RequireAuth } from "@/components/auth/require-auth";
import { AppNavbar } from "@/components/navbar/app-navbar";
import { SkipLink } from "@/components/skip-link";
import { AppFooter } from "@/pages/web/app-footer";

export default function WebLayout({ children }: { children: ReactNode }) {
	return (
		<RequireAuth requireProfile>
			<SkipLink />
			<AppNavbar />
			{children}
			<AppFooter />
		</RequireAuth>
	);
}
