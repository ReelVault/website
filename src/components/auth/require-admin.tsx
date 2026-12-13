import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, startTransition, useEffect } from "react";
import { useMePermissions } from "@/client/hooks/use-viewer";
import { LoadingScreen } from "@/components/loading-screen";

/** Client-side guard for the admin area. The API remains the source of authorization. */
export function RequireAdmin({ children }: { children: ReactNode }) {
	const navigate = useNavigate();
	const { isLoading, hasPermission } = useMePermissions();
	const isAdmin = hasPermission("admin.access");

	useEffect(() => {
		if (!(isLoading || isAdmin)) startTransition(() => navigate({ to: "/dashboard", replace: true }));
	}, [isAdmin, isLoading, navigate]);

	if (isLoading || !isAdmin) return <LoadingScreen />;

	return <>{children}</>;
}
